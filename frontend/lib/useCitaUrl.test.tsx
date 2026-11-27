import { renderHook } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";
import type { Citation } from "./api/types";
import { useCitaUrl } from "./useCitaUrl";

const path = "/c/Informes";
const router = { push: vi.fn(), replace: vi.fn(), back: vi.fn() };
let params: URLSearchParams;
vi.mock("next/navigation", () => ({
  usePathname: () => path, useSearchParams: () => params, useRouter: () => router,
}));

beforeEach(() => {
  vi.clearAllMocks();
  params = new URLSearchParams();
});

test("abrir una cita crea una entrada y Atrás elimina los tres parámetros", () => {
  const citation: Citation = {
    doc_id: "a b", n: 2, page: 4, doc_title: "Manual", quote: "", chunk_id: "p4", highlight: null, score: 1,
  };
  const { result, rerender } = renderHook(useCitaUrl);
  result.current.open(citation);
  expect(router.push).toHaveBeenCalledWith(path + "?doc=a+b&page=4&cita=2");
  params = new URLSearchParams(router.push.mock.calls[0][0].split("?")[1]);
  rerender();
  expect(result.current).toMatchObject({ doc: "a b", page: 4, cita: 2 });
  result.current.close();
  expect(router.back).toHaveBeenCalledOnce();
  params = new URLSearchParams();
  rerender();
  expect(result.current).toMatchObject({ doc: undefined, page: undefined, cita: undefined });
});

test("un documento empieza en la primera página y un enlace se cierra en su colección", () => {
  params = new URLSearchParams("doc=a&page=2&otra=x&cita=3");
  const { result, rerender } = renderHook(useCitaUrl);
  result.current.setPage(5);
  expect(router.replace).toHaveBeenCalledWith(path + "?doc=a&page=5&otra=x&cita=3");
  result.current.close();
  expect(router.replace).toHaveBeenLastCalledWith(path);
  params = new URLSearchParams();
  rerender();
  result.current.openDoc("a/b");
  expect(router.push).toHaveBeenCalledWith(path + "?doc=a%2Fb&page=1");
});

test.each(["0", "-1", "2.5", "1abc", "Infinity", ""])("descarta la página y la cita inválidas «%s»", (value) => {
  params = new URLSearchParams({ page: value, cita: value });
  const { result } = renderHook(useCitaUrl);
  expect(result.current.page).toBeUndefined();
  expect(result.current.cita).toBeUndefined();
});
