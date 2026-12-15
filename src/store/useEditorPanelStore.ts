import { create } from "zustand";

export type EditorPanel =
  | "furnishings"
  | "materials"
  | "walls"
  | "openings"
  | "roof"
  | "exterior"
  | "layers"
  | "settings"
  | null;

interface EditorPanelState {
  activePanel: EditorPanel;

  openPanel: (panel: Exclude<EditorPanel, null>) => void;
  togglePanel: (panel: Exclude<EditorPanel, null>) => void;
  closePanel: () => void;
}

export const useEditorPanelStore = create<EditorPanelState>(
  (set) => ({
    activePanel: null,

    openPanel: (panel) => {
      set({ activePanel: panel });
    },

    togglePanel: (panel) => {
      set((state) => ({
        activePanel:
          state.activePanel === panel ? null : panel,
      }));
    },

    closePanel: () => {
      set({ activePanel: null });
    },
  })
);
