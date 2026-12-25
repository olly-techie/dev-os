import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { idbStorage } from '../lib/persistence';
import {
  type FsNode,
  type FsNodeType,
  type FsState,
  copyNode as copyNodePure,
  createNode as createNodePure,
  createSeedFs,
  ROOT_ID,
  deleteNode as deleteNodePure,
  moveNode as moveNodePure,
  renameNode as renameNodePure,
  writeFile as writeFilePure,
} from '../lib/fs';

interface FsActions {
  createNode: (parentId: string, name: string, type: FsNodeType, content?: string) => FsNode;
  writeFile: (id: string, content: string) => void;
  renameNode: (id: string, newName: string) => void;
  deleteNode: (id: string) => void;
  moveNode: (id: string, newParentId: string) => void;
  copyNode: (id: string, newParentId: string) => FsNode;
  replaceFs: (state: FsState) => void;
  resetFs: () => void;
}

export type FsStore = FsState & FsActions;

export const useFsStore = create<FsStore>()(
  persist(
    (set, get) => ({
      ...createSeedFs(),

      createNode: (parentId, name, type, content) => {
        const result = createNodePure(get(), parentId, name, type, content);
        set({ nodes: result.state.nodes });
        return result.node;
      },
      writeFile: (id, content) =>
        set((state) => ({ nodes: writeFilePure(state, id, content).nodes })),
      renameNode: (id, newName) =>
        set((state) => ({ nodes: renameNodePure(state, id, newName).nodes })),
      deleteNode: (id) => set((state) => ({ nodes: deleteNodePure(state, id).nodes })),
      moveNode: (id, newParentId) =>
        set((state) => ({ nodes: moveNodePure(state, id, newParentId).nodes })),
      copyNode: (id, newParentId) => {
        const result = copyNodePure(get(), id, newParentId);
        set({ nodes: result.state.nodes });
        return result.node;
      },
      replaceFs: (fs) => set({ nodes: fs.nodes }),
      resetFs: () => set({ nodes: createSeedFs().nodes }),
    }),
    {
      name: 'dev-os-fs',
      storage: createJSONStorage(() => idbStorage),
      partialize: (state) => ({ nodes: state.nodes }),
      merge: (persisted, current) => {
        const saved = persisted as Partial<FsState> | undefined;
        return {
          ...current,
          nodes: saved?.nodes && saved.nodes[ROOT_ID] ? saved.nodes : current.nodes,
        };
      },
    },
  ),
);
