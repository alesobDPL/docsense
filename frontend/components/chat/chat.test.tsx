import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, onTestFinished, test, vi } from "vitest";
import { TooltipProvider } from "@/components/ui/tooltip";
import * as api from "@/lib/api/client";
import type { ApiError } from "@/lib/api/errores";
import type { ChatMessage, ChatResponse, Citation } from "@/lib/api/types";
import { textos } from "@/lib/textos";
import { AnswerBlock } from "./AnswerBlock";
import { ChatThread } from "./ChatThread";
import { CitationChip } from "./CitationChip";
import { Composer } from "./Composer";
import { SuggestedQuestions } from "./SuggestedQuestions";

const citation: Citation = {
  n: 2,
  doc_id: "politica",
  doc_title: "Política de datos",
  page: 4,
  chunk_id: "pasaje",
  score: 0.9,
  quote: "Extracto sobre la conservación de datos.",
  highlight: null,
};
const citationLabel = "Cita 2: Política de datos, página 4";

const response: ChatResponse = {
  answer: "La política explica el plazo [2].",
  intent: "answer",
  abstained: false,
  citations: [citation],
  chunks_used: [],
  metrics: {},
};
const userMessage: ChatMessage = { id: "1", role: "user", text: "¿Cuál es el plazo?" };
const assistantMessage: ChatMessage = {
  id: "2",
  role: "assistant",
  text: response.answer,
  response,
};
const threadProps = {
  messages: [],
  pending: false,
  docsCount: 3,
  error: null,
  demo: false,
  onRetry: () => {},
  onCite: () => {},
};

test("P6 muestra chips y fuentes usadas, y omite los marcadores sin cita", () => {
  const first = { ...citation, n: 1, doc_title: "Manual", quote: "Extracto del manual." };
  const unused = { ...citation, n: 3, doc_title: "Informe" };
  const { container } = render(
    <TooltipProvider>
      <AnswerBlock
        response={{
          ...response,
          answer: "X [1] Y [2] Z [9].",
          citations: [first, citation, unused],
        }}
        onCite={vi.fn()}
      />
    </TooltipProvider>,
  );

  expect(screen.getAllByRole("button", { name: /^Cita / })).toHaveLength(2);
  expect(screen.getByRole("button", { name: citationLabel })).toHaveTextContent("2");
  expect(container).not.toHaveTextContent(/9/);
  expect(screen.getByText(textos.chat.fuentes)).toBeVisible();
  const sources = screen.getByRole("list");
  expect(within(sources).getAllByRole("listitem")).toHaveLength(2);
  expect(sources).toHaveTextContent(citation.quote);
  expect(sources).not.toHaveTextContent(unused.doc_title);
});

test("P6 mantiene un chip por marcador y una fuente por cita repetida", () => {
  render(
    <TooltipProvider>
      <AnswerBlock response={{ ...response, answer: "[2][2]" }} onCite={vi.fn()} />
    </TooltipProvider>,
  );
  expect(screen.getAllByRole("button", { name: citationLabel })).toHaveLength(2);
  expect(screen.getAllByRole("listitem")).toHaveLength(1);
});

test("CitationChip muestra el extracto al pasar el puntero y entrega su botón al hacer clic", async () => {
  const user = userEvent.setup();
  const onClick = vi.fn();
  render(
    <TooltipProvider delayDuration={0}>
      <CitationChip citation={citation} active onClick={onClick} />
    </TooltipProvider>,
  );

  const chip = screen.getByRole("button", { name: citationLabel });
  expect(chip).toHaveClass("bg-hl-soft", "text-hl-ink", "min-h-11", "min-w-11");
  await user.hover(chip);
  const tooltip = await screen.findByRole("tooltip");
  expect(tooltip).toHaveTextContent(citationLabel);
  expect(tooltip).toHaveTextContent(citation.quote);
  await user.click(chip);
  expect(onClick).toHaveBeenCalledExactlyOnceWith(chip);
});

test("CitationChip muestra el extracto al enfocar con el teclado", async () => {
  const user = userEvent.setup();
  render(
    <TooltipProvider>
      <CitationChip citation={citation} active={false} onClick={vi.fn()} />
    </TooltipProvider>,
  );
  await user.tab();
  const chip = screen.getByRole("button", { name: citationLabel });
  expect(chip).toHaveFocus();
  expect(await screen.findByRole("tooltip")).toHaveTextContent(citation.quote);
  expect(chip).not.toHaveClass("bg-hl-soft");
});

test("P4 muestra el estado vacío y las sugerencias conservan el objeto pulsado", async () => {
  const user = userEvent.setup();
  const onPick = vi.fn();
  const questions = [textos.demo.sugeridas[0], { text: "¿Qué dice el manual?" }];
  render(
    <>
      <ChatThread {...threadProps} />
      <SuggestedQuestions questions={questions} onPick={onPick} />
    </>,
  );

  expect(screen.getByRole("heading", { name: textos.chat.tituloVacio })).toBeVisible();
  expect(screen.getByRole("heading", { name: textos.chat.sugerencias })).toBeVisible();
  for (const question of questions) {
    await user.click(screen.getByRole("button", { name: question.text }));
    expect(onPick.mock.lastCall?.[0]).toBe(question);
  }
});

test("P5 muestra la pregunta y el esqueleto durante la búsqueda, con anuncios moderados", () => {
  const { container } = render(<ChatThread {...threadProps} messages={[userMessage]} pending />);

  const live = container.querySelector('[aria-live="polite"]') as HTMLElement;
  expect(within(live).getByText(userMessage.text)).toBeVisible();
  expect(within(live).getByText("Buscando en 3 documentos…")).toBeVisible();
  expect(live.querySelector('[aria-hidden="true"]')).toBeInTheDocument();
  expect(screen.queryByText(textos.chat.tituloVacio)).not.toBeInTheDocument();
});

test("ChatThread entrega la cita y el botón que la activó", async () => {
  const onCite = vi.fn();
  render(
    <TooltipProvider>
      <ChatThread
        {...threadProps}
        messages={[userMessage, assistantMessage]}
        activeCite={citation.n}
        onCite={onCite}
      />
    </TooltipProvider>,
  );

  const chip = screen.getByRole("button", { name: citationLabel });
  await userEvent.click(chip);
  expect(chip).toHaveClass("bg-hl-soft", "text-hl-ink");
  expect(onCite).toHaveBeenCalledExactlyOnceWith(citation, chip);
});

test("ChatThread baja solo con mensajes nuevos y respeta la posición de lectura", () => {
  const { container, rerender } = render(<ChatThread {...threadProps} />);
  const thread = container.querySelector('[aria-live="polite"]') as HTMLElement;
  expect(thread).toHaveClass("motion-safe:scroll-smooth");
  let height = 600;
  Object.defineProperties(thread, {
    clientHeight: { value: 100 },
    scrollHeight: { get: () => height },
  });
  const scrollTo = vi.fn();
  Object.defineProperty(thread, "scrollTop", { configurable: true, set: scrollTo, get: () => 500 });

  rerender(<ChatThread {...threadProps} messages={[userMessage]} />);
  expect(scrollTo).toHaveBeenCalledExactlyOnceWith(600);
  scrollTo.mockClear();
  rerender(<ChatThread {...threadProps} messages={[userMessage]} pending />);
  expect(scrollTo).not.toHaveBeenCalled();

  Object.defineProperty(thread, "scrollTop", { get: () => 200 });
  fireEvent.scroll(thread);
  height = 800;
  const next = { ...userMessage, id: "3" };
  rerender(<ChatThread {...threadProps} messages={[userMessage, next]} />);
  expect(scrollTo).not.toHaveBeenCalled();

  Object.defineProperty(thread, "scrollTop", { get: () => 700 });
  fireEvent.scroll(thread);
  height = 1000;
  rerender(<ChatThread {...threadProps} messages={[userMessage, next, { ...next, id: "4" }]} />);
  expect(scrollTo).toHaveBeenCalledExactlyOnceWith(1000);
});

test("P7 conserva el texto de la abstención sin chips ni fuentes", () => {
  render(
    <AnswerBlock
      response={{ ...response, answer: "Prueba a reformular. [2]", abstained: true }}
      onCite={vi.fn()}
    />,
  );
  expect(screen.getByText("Prueba a reformular.")).toBeVisible();
  expect(screen.queryByRole("button", { name: /^Cita / })).not.toBeInTheDocument();
  expect(screen.queryByText(textos.chat.fuentes)).not.toBeInTheDocument();
});

test.each([
  ["missing_api_key", textos.errores.missing_api_key],
  ["chat_failed", textos.errores.imprevisto],
  ["empty_collection", textos.errores.imprevisto],
  ["constructor", textos.errores.imprevisto],
])("P8 traduce el código %s y permite reintentar", async (code, message) => {
  const onRetry = vi.fn();
  const error: ApiError = { name: "ApiError", status: 503, code, message: "Detalle interno" };
  render(<ChatThread {...threadProps} error={error} onRetry={onRetry} />);

  const alert = screen.getByRole("alert");
  expect(alert).toHaveTextContent(message);
  expect(alert).not.toHaveTextContent(error.message);
  expect(alert).not.toHaveTextContent(code);
  await userEvent.click(within(alert).getByRole("button", { name: textos.app.reintentar }));
  expect(onRetry).toHaveBeenCalledOnce();
});

test.each([
  ["codigo_que_no_existe", textos.errores.imprevisto],
  ["toString", textos.errores.imprevisto],
  ["no_text", textos.errores.no_text],
])("el banner muestra el texto del cliente para %s", (code, message) => {
  const lookup = vi.spyOn(api, "mensajeDeError");
  onTestFinished(() => lookup.mockRestore());
  const error: ApiError = { name: "ApiError", status: 400, code, message: "Detalle interno" };
  render(<ChatThread {...threadProps} error={error} />);

  expect(within(screen.getByRole("alert")).getByText(message, { exact: true })).toBeVisible();
  expect(lookup).toHaveBeenCalledWith(code);
});

test("La pregunta libre en demo muestra el aviso aun si hay una pregunta más reciente", () => {
  const freeQuestion: ChatMessage = {
    ...assistantMessage,
    response: { ...response, intent: "demo_free_question" },
  };
  render(
    <ChatThread
      {...threadProps}
      demo
      messages={[userMessage, freeQuestion, { ...userMessage, id: "3" }]}
    />,
  );
  expect(screen.getByText(textos.demo.preguntaLibre)).toBeVisible();
  expect(screen.queryByText(response.answer)).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: /^Cita / })).not.toBeInTheDocument();
});

test("Composer recorta, admite saltos de línea y vacía el campo al enviar", async () => {
  const user = userEvent.setup();
  const onSend = vi.fn();
  render(<Composer disabled={false} onSend={onSend} />);
  const field = screen.getByRole("textbox", { name: textos.chat.pregunta });
  const send = screen.getByRole("button", { name: textos.chat.enviar });

  await user.type(field, "  {Enter}");
  expect(onSend).not.toHaveBeenCalled();
  await user.type(field, "Primera{Shift>}{Enter}{/Shift}segunda  ");
  expect(field).toHaveValue("  Primera\nsegunda  ");
  expect(onSend).not.toHaveBeenCalled();
  await user.keyboard("{Enter}");
  expect(onSend).toHaveBeenCalledExactlyOnceWith("Primera\nsegunda");
  expect(field).toHaveValue("");

  await user.type(field, " Otra pregunta ");
  await user.click(send);
  expect(onSend).toHaveBeenLastCalledWith("Otra pregunta");
  expect(field).toHaveValue("");
});

test("Composer bloquea el envío desde ambos controles al deshabilitarse", async () => {
  const user = userEvent.setup();
  const onSend = vi.fn();
  const { rerender } = render(<Composer disabled={false} onSend={onSend} />);
  const field = screen.getByRole("textbox", { name: textos.chat.pregunta });
  const send = screen.getByRole("button", { name: textos.chat.enviar });
  await user.type(field, "Borrador");

  rerender(<Composer disabled onSend={onSend} />);
  expect(field).toBeDisabled();
  expect(send).toBeDisabled();
  await user.keyboard("{Enter}");
  await user.click(send);
  expect(onSend).not.toHaveBeenCalled();
});
