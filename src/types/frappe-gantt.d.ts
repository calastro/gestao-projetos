declare module "frappe-gantt" {
  export type GanttTask = {
    custom_class?: string;
    dependencies?: string | string[];
    end: string;
    id: string;
    name: string;
    progress?: number;
    start: string;
    [key: string]: unknown;
  };

  export type GanttOptions = {
    auto_move_label?: boolean;
    bar_height?: number;
    container_height?: number | "auto";
    language?: string;
    on_click?: (task: GanttTask) => void;
    popup?: (context: {
      add_action: (label: string, callback: () => void) => void;
      chart: unknown;
      get_details: () => HTMLElement;
      get_subtitle: () => HTMLElement;
      get_title: () => HTMLElement;
      set_details: (html: string) => void;
      set_subtitle: (html: string) => void;
      set_title: (html: string) => void;
      task: GanttTask;
    }) => false | string | void;
    popup_on?: "click" | "hover";
    readonly?: boolean;
    readonly_dates?: boolean;
    readonly_progress?: boolean;
    scroll_to?: "end" | "start" | "today" | string;
    today_button?: boolean;
    view_mode?: "Day" | "Month" | "Week" | "Year";
    view_mode_select?: boolean;
  };

  export default class Gantt {
    constructor(
      element: Element | string,
      tasks: GanttTask[],
      options?: GanttOptions,
    );
    change_view_mode(viewMode: NonNullable<GanttOptions["view_mode"]>, maintainPos?: boolean): void;
    destroy?: () => void;
  }
}
