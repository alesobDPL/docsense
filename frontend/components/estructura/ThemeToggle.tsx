"use client";

import { Monitor, Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { textos } from "@/lib/textos";

const themes = [
  { value: "light", label: textos.header.temaClaro, icon: Sun },
  { value: "dark", label: textos.header.temaOscuro, icon: Moon },
  { value: "system", label: textos.header.temaSistema, icon: Monitor },
];

export function ThemeToggle() {
  const { theme, setTheme } = useTheme();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={textos.header.tema}
        className="grid min-h-11 min-w-11 place-items-center rounded-control text-ink-2 hover:bg-side focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
      >
        <Sun aria-hidden="true" className="size-4 dark:hidden" />
        <Moon aria-hidden="true" className="hidden size-4 dark:block" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuRadioGroup value={theme}>
          {themes.map(({ value, label, icon: Icon }) => (
            <DropdownMenuRadioItem key={value} value={value} onSelect={() => setTheme(value)}>
              <Icon aria-hidden="true" className="mr-2 size-4" />
              {label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
