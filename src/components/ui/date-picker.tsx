"use client";

import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { CalendarDays, ChevronLeft, ChevronRight, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { DayPicker } from "react-day-picker";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type DatePickerProps = {
  align?: "end" | "start";
  label: string;
  onChange: (value: string) => void;
  placeholder?: string;
  value?: string;
};

export function DatePicker({
  align = "start",
  label,
  onChange,
  placeholder = "Selecionar data",
  value,
}: DatePickerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const selected = useMemo(() => (value ? new Date(`${value}T12:00:00`) : undefined), [value]);
  const [isOpen, setIsOpen] = useState(false);
  const [month, setMonth] = useState<Date>(selected ?? new Date());

  useEffect(() => {
    function handlePointerDown(event: MouseEvent) {
      if (!containerRef.current?.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }

    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setIsOpen(false);
      }
    }

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleEscape);

    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

  return (
    <div className="min-w-0 space-y-2" ref={containerRef}>
      <span className="text-sm text-slate-300">{label}</span>

      <div className="relative">
        <button
          className={cn(
            "flex h-12 w-full items-center justify-between rounded-2xl border border-white/10 bg-slate-950/60 px-4 pr-12 text-left text-sm outline-none transition hover:border-cyan-400/30",
            isOpen && "border-cyan-400/60 ring-2 ring-cyan-400/20",
          )}
          onClick={() => {
            if (!isOpen) {
              setMonth(selected ?? new Date());
            }

            setIsOpen((state) => !state);
          }}
          type="button"
        >
          <span className={cn("truncate", selected ? "text-slate-100" : "text-slate-500")}>
            {selected ? format(selected, "dd 'de' MMMM 'de' yyyy", { locale: ptBR }) : placeholder}
          </span>

          <CalendarDays className="shrink-0 text-slate-400" size={16} />
        </button>

        {value ? (
          <button
            className="absolute top-1/2 right-10 -translate-y-1/2 rounded-full p-1 text-slate-400 transition hover:bg-white/5 hover:text-white"
            onClick={(event) => {
              event.stopPropagation();
              onChange("");
              setIsOpen(false);
            }}
            type="button"
          >
            <X size={14} />
          </button>
        ) : null}

        {isOpen ? (
          <div
            className={cn(
              "absolute z-50 mt-3 w-[min(320px,calc(100vw-2rem))] max-w-[calc(100vw-2rem)] rounded-[28px] border border-white/10 bg-slate-950/95 p-4 shadow-[0_24px_80px_-30px_rgba(8,145,178,0.5)] backdrop-blur",
              align === "end" ? "right-0" : "left-0",
            )}
          >
            <div className="mb-3 flex items-center justify-between">
              <button
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 text-slate-300 transition hover:bg-white/5 hover:text-white"
                onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}
                type="button"
              >
                <ChevronLeft size={16} />
              </button>

              <p className="text-sm font-semibold text-white">
                {format(month, "MMMM 'de' yyyy", { locale: ptBR })}
              </p>

              <button
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 text-slate-300 transition hover:bg-white/5 hover:text-white"
                onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))}
                type="button"
              >
                <ChevronRight size={16} />
              </button>
            </div>

            <DayPicker
              className="text-sm"
              classNames={{
                button_next: "hidden",
                button_previous: "hidden",
                chevron: "hidden",
                day: "h-10 w-10 rounded-xl p-0 font-medium text-slate-200 hover:bg-white/10",
                day_button: "h-10 w-10 rounded-xl",
                disabled: "text-slate-600",
                month: "w-full",
                month_grid: "w-full border-separate border-spacing-y-1.5",
                months: "w-full",
                selected:
                  "bg-cyan-400 text-slate-950 hover:bg-cyan-300 hover:text-slate-950 focus:bg-cyan-300",
                today: "border border-cyan-400/50 text-cyan-200",
                weekday: "pb-2 text-xs font-semibold uppercase tracking-[0.16em] text-slate-500",
              }}
              locale={ptBR}
              mode="single"
              month={month}
              onMonthChange={setMonth}
              onSelect={(date) => {
                onChange(date ? format(date, "yyyy-MM-dd") : "");
                setIsOpen(false);
              }}
              selected={selected}
              showOutsideDays
            />

            <div className="mt-4 flex justify-end">
              <Button onClick={() => setIsOpen(false)} variant="secondary">
                Fechar
              </Button>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
