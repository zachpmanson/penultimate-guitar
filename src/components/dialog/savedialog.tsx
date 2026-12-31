import useSavedTabs from "@/hooks/useSavedTabs";
import { TabLinkDto } from "@/models/models";
import { ChangeEvent, Dispatch, KeyboardEvent, KeyboardEventHandler, SetStateAction, useState } from "react";
import { dedupe } from "@/utils/dedupe";
import { pickerFolders } from "@/utils/sort";
import DialogButton from "../buttons/dialogbutton";
import BaseDialog from "../shared/basedialog";

type SaveDialogProps = {
  isOpen: boolean;
  setIsOpen: Dispatch<SetStateAction<boolean>>;
  tab: TabLinkDto;
};

export default function SaveDialog({ isOpen, setIsOpen, tab }: SaveDialogProps) {
  return (
    <BaseDialog isOpen={isOpen} onClose={() => setIsOpen(false)} title="Save tab to folder">
      <FolderPicker tab={tab} onClose={() => setIsOpen(false)} />
    </BaseDialog>
  );
}

type FolderPickerProps =
  | { tab: TabLinkDto; onClose: () => void; children?: never }
  | { tab?: never; onClose?: never; children: (folders: string[]) => React.ReactNode };

export function FolderPicker({ tab, onClose, children }: FolderPickerProps) {
  const { setTabFolders, savedTabs } = useSavedTabs();
  const [selection, setSelection] = useState<string[]>();
  const [addingNew, setAddingNew] = useState(false);
  const [newFolders, setNewFolders] = useState<string[]>([]);
  const [newFolder, setNewFolder] = useState("");
  const folders = pickerFolders([...savedTabs.map((f) => f.name), ...newFolders]);
  // Single-tab edits start with its memberships. Imports only add to explicitly chosen folders.
  const currentFolders =
    selection ?? (tab ? savedTabs.filter((f) => f.tabs.some((t) => t.taburl === tab.taburl)).map((f) => f.name) : []);

  const handleFolderChange = (event: ChangeEvent<HTMLInputElement>) => {
    const { checked, value } = event.target;
    setSelection(checked ? [...currentFolders, value] : currentFolders.filter((f) => f !== value));
  };

  const handleNewFolderChange = (event: ChangeEvent<HTMLInputElement>) => {
    setNewFolder(event.target.value);
  };

  const handleKeyDown: KeyboardEventHandler<HTMLInputElement> = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") addNew();
  };

  const addNew = () => {
    let trimmedName = newFolder.trim();
    if (!!trimmedName && trimmedName.length < 20) {
      setNewFolders(dedupe<string>([...newFolders, trimmedName]));
      setSelection(dedupe<string>([...currentFolders, trimmedName]));
    }
    setNewFolder("");
    setAddingNew(false);
  };

  return (
    <>
      <div className="flex flex-col max-h-[45vh] overflow-y-auto">
        {folders.map((f) => (
          <label key={f} className="w-full text-lg">
            <input
              type="checkbox"
              value={f}
              name={f}
              checked={currentFolders.includes(f)}
              onChange={handleFolderChange}
            />{" "}
            {f}
          </label>
        ))}
      </div>
      <div className="flex flex-col gap-4 mt-4">
        <div className="flex justify-between">
          {addingNew ? (
            <div className="w-full">
              <input
                autoFocus
                className="block w-full p-2 text-sm text-gray-900 border border-gray-300 rounded-lg bg-gray-50 focus:ring-blue-500 focus:border-blue-500 "
                type="text"
                placeholder="New folder..."
                onBlur={addNew}
                onKeyDown={handleKeyDown}
                onChange={handleNewFolderChange}
              />
            </div>
          ) : (
            <>
              <div>
                <DialogButton onClick={() => setAddingNew(true)} disabled={false}>
                  New
                </DialogButton>
              </div>
              {tab ? (
                <DialogButton
                  onClick={() => {
                    setTabFolders(tab, currentFolders);
                    onClose();
                  }}
                >
                  Save
                </DialogButton>
              ) : (
                children(currentFolders)
              )}
            </>
          )}
        </div>
      </div>
    </>
  );
}
