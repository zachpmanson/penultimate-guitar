import { Menu } from "@headlessui/react";
import { EllipsisHorizontalIcon } from "@heroicons/react/24/solid";
import Link from "next/link";
import type { ReactNode } from "react";

export default function BaseMenu({
  label,
  buttonClassName,
  align = "right",
  children,
}: {
  label: string;
  buttonClassName: string;
  align?: "center" | "right";
  children: ReactNode;
}) {
  return (
    <Menu as="div" className="relative">
      <Menu.Button aria-label={label} className={buttonClassName}>
        <EllipsisHorizontalIcon className="w-5 h-5" />
      </Menu.Button>
      <Menu.Items
        className={`absolute z-20 mt-2 w-max rounded-md bg-white dark:bg-gray-800 p-1 shadow-lg ring-1 ring-gray-500/20 focus:outline-hidden ${
          align === "center" ? "left-1/2 -translate-x-1/2" : "right-0"
        }`}
      >
        {children}
      </Menu.Items>
    </Menu>
  );
}

type MenuItemProps = { children: ReactNode } & ({ href: string } | { onClick: () => void; onContextMenu?: () => void });

export function MenuItem(props: MenuItemProps) {
  const className =
    "flex w-full items-center gap-1.5 rounded-md px-2 py-1.5 text-left text-sm no-underline data-[headlessui-state~=active]:bg-blue-700 data-[headlessui-state~=active]:text-white";
  return "href" in props ? (
    <Menu.Item as={Link} className={className} {...props} />
  ) : (
    <Menu.Item as="button" className={className} {...props} />
  );
}
