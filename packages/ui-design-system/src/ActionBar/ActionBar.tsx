import { Children, type ReactNode } from 'react';
import { Icon, type IconProps } from 'ui-icons';
import { Button } from '../Button/Button';

type ActionBarProps = {
  children?: ReactNode;
  more?: { icon: IconProps['icon']; onClick: () => void };
};

// A child can render null later without ActionBar rendering again, so emptiness is read from the slot.
const actionSlotClassName = [
  'peer flex items-stretch empty:hidden',
  'peer-[:not(:empty)]:before:mx-sm peer-[:not(:empty)]:before:w-px',
  'peer-[:not(:empty)]:before:shrink-0 peer-[:not(:empty)]:before:self-stretch',
  "peer-[:not(:empty)]:before:bg-purple-border peer-[:not(:empty)]:before:content-['']",
  'dark:peer-[:not(:empty)]:before:bg-grey-border',
].join(' ');

export function ActionBar({ children, more }: ActionBarProps) {
  const childrenArray = Children.toArray(children);
  return (
    <div className="inline-flex items-stretch bg-purple-background-light border border-purple-border rounded-md dark:bg-grey-background-light dark:border-grey-border p-sm">
      {childrenArray.map((child, index) => (
        <div key={index} className={actionSlotClassName}>
          {child}
        </div>
      ))}
      {more ? (
        <div className="peer-[:not(:empty)]:ms-sm flex">
          <Button variant="secondary" appearance="stroked" mode="icon" onClick={more.onClick}>
            <Icon icon={more.icon} className="size-4" />
          </Button>
        </div>
      ) : null}
    </div>
  );
}

type ActionButtonProps = {
  icon?: IconProps['icon'];
  text: string;
  disabled?: boolean;
  onClick: () => void;
};

export function ActionButton({ icon, disabled, text, onClick }: ActionButtonProps) {
  return (
    <Button disabled={disabled} appearance="link" onClick={onClick}>
      {icon ? <Icon icon={icon} className="size-4" /> : null}
      <span>{text}</span>
    </Button>
  );
}
