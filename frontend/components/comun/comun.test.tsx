import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { FileText } from "lucide-react";
import { expect, test, vi } from "vitest";
import { EmptyState } from "./EmptyState";
import { ErrorBanner } from "./ErrorBanner";
import { Skeleton } from "./Skeleton";

test("ErrorBanner muestra Reintentar solo si recibe onRetry", async () => {
  const onRetry = vi.fn();
  const { rerender } = render(<ErrorBanner message="Error de prueba" />);
  expect(screen.queryByRole("button", { name: "Reintentar" })).toBeNull();

  rerender(<ErrorBanner message="Error de prueba" onRetry={onRetry} />);
  await userEvent.click(screen.getByRole("button", { name: "Reintentar" }));
  expect(onRetry).toHaveBeenCalledOnce();
});

test("ErrorBanner expone el mensaje como alerta", () => {
  render(<ErrorBanner message="Error de prueba" />);
  expect(screen.getByRole("alert")).toHaveTextContent("Error de prueba");
});

test("EmptyState muestra el título, el cuerpo y la acción", () => {
  render(<EmptyState icon={FileText} title="Sin fuentes" body="Sube un PDF" action={<button>Subir</button>} />);
  expect(screen.getByRole("heading", { name: "Sin fuentes" })).toBeInTheDocument();
  expect(screen.getByText("Sube un PDF")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Subir" })).toBeInTheDocument();
});

test("Skeleton admite clases y se oculta de la tecnología de asistencia", () => {
  const { container } = render(<Skeleton className="h-4" />);
  expect(container.firstElementChild).toHaveClass("h-4");
  expect(container.firstElementChild).toHaveAttribute("aria-hidden", "true");
});
