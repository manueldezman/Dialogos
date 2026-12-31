import type { ReactNode } from "react";
import Svg, { Circle, Path, Rect } from "react-native-svg";

type IconProps = {
  color: string;
  size?: number;
};

type StrokeIconProps = IconProps & {
  strokeWidth?: number;
};

function StrokeIcon({
  color,
  size = 22,
  strokeWidth = 1.7,
  children,
}: StrokeIconProps & { children: ReactNode }) {
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {children}
    </Svg>
  );
}

export function LibraryIcon({ color, size }: IconProps) {
  return (
    <StrokeIcon color={color} size={size}>
      <Path d="M12 6.5C10.4 5.2 8.2 4.5 4.5 4.5v13c3.7 0 5.9.7 7.5 2 1.6-1.3 3.8-2 7.5-2v-13c-3.7 0-5.9.7-7.5 2Z" />
      <Path d="M12 6.5v13" />
    </StrokeIcon>
  );
}

export function ReaderIcon({ color, size }: IconProps) {
  return (
    <StrokeIcon color={color} size={size}>
      <Path d="M7 3.5h7l4 4V20a.5.5 0 0 1-.5.5h-10A.5.5 0 0 1 7 20V4a.5.5 0 0 1 .5-.5Z" />
      <Path d="M14 3.5V8h4" />
      <Path d="M9.5 12.5h5M9.5 15.5h5M9.5 18h3" />
    </StrokeIcon>
  );
}

export function PlayerIcon({ color, size }: IconProps) {
  return (
    <StrokeIcon color={color} size={size}>
      <Path d="M4 14v-2a8 8 0 0 1 16 0v2" />
      <Rect x="3" y="13.5" width="4" height="6.5" rx="1.6" />
      <Rect x="17" y="13.5" width="4" height="6.5" rx="1.6" />
    </StrokeIcon>
  );
}

export function SettingsIcon({ color, size }: IconProps) {
  return (
    <StrokeIcon color={color} size={size}>
      <Path d="M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4" />
    </StrokeIcon>
  );
}

export function SearchIcon({ color, size = 18 }: IconProps) {
  return (
    <StrokeIcon color={color} size={size} strokeWidth={1.7}>
      <Circle cx="11" cy="11" r="6.4" />
      <Path d="M15.8 15.8 20 20" />
    </StrokeIcon>
  );
}

export function FilterIcon({ color, size = 17 }: IconProps) {
  return (
    <StrokeIcon color={color} size={size} strokeWidth={1.7}>
      <Path d="M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4" />
    </StrokeIcon>
  );
}

export function PlusIcon({ color, size = 15 }: IconProps) {
  return (
    <StrokeIcon color={color} size={size} strokeWidth={1.8}>
      <Path d="M12 5v14M5 12h14" />
    </StrokeIcon>
  );
}

export function DocumentIcon({ color, size = 19 }: IconProps) {
  return (
    <StrokeIcon color={color} size={size} strokeWidth={1.6}>
      <Path d="M7 3.5h7l4 4V20a.5.5 0 0 1-.5.5h-10A.5.5 0 0 1 7 20V4a.5.5 0 0 1 .5-.5Z" />
      <Path d="M14 3.5V8h4" />
      <Path d="M9.5 12.5h5M9.5 15.5h5M9.5 18h3" />
    </StrokeIcon>
  );
}

export function NotesIcon({ color, size }: IconProps) {
  return (
    <StrokeIcon color={color} size={size}>
      <Path d="M6.5 4h11a1 1 0 0 1 1 1v15l-6.5-4.2L5.5 20V5a1 1 0 0 1 1-1Z" />
      <Path d="M9.5 8.5h5M9.5 12h3.5" />
    </StrokeIcon>
  );
}

export function PlayIcon({ color, size = 22 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        d="M8.5 5.6v12.8a.8.8 0 0 0 1.22.68l10.1-6.4a.8.8 0 0 0 0-1.36L9.72 4.92A.8.8 0 0 0 8.5 5.6Z"
        fill={color}
      />
    </Svg>
  );
}

export function PauseIcon({ color, size = 22 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Rect x="7" y="5" width="3.6" height="14" rx="1.2" fill={color} />
      <Rect x="13.4" y="5" width="3.6" height="14" rx="1.2" fill={color} />
    </Svg>
  );
}

export function WaveformIcon({ color, size = 18 }: IconProps) {
  return (
    <StrokeIcon color={color} size={size} strokeWidth={1.7}>
      <Path d="M4 10v4M8 7v10M12 4v16M16 7v10M20 10v4" />
    </StrokeIcon>
  );
}

export function SparkleIcon({ color, size = 18 }: IconProps) {
  return (
    <StrokeIcon color={color} size={size} strokeWidth={1.7}>
      <Path d="M12 4l1.8 5.2L19 11l-5.2 1.8L12 18l-1.8-5.2L5 11l5.2-1.8L12 4Z" />
    </StrokeIcon>
  );
}

export function CopyIcon({ color, size = 17 }: IconProps) {
  return (
    <StrokeIcon color={color} size={size} strokeWidth={1.7}>
      <Path d="M9 9h9.5v11H9z" />
      <Path d="M5.5 15H5V4h9.5v.5" />
    </StrokeIcon>
  );
}

export function ShareIcon({ color, size = 17 }: IconProps) {
  return (
    <StrokeIcon color={color} size={size} strokeWidth={1.7}>
      <Path d="M12 15V4M8 7.5 12 3.5l4 4" />
      <Path d="M6 11v8h12v-8" />
    </StrokeIcon>
  );
}

export function ChevronLeftIcon({ color, size = 18 }: IconProps) {
  return (
    <StrokeIcon color={color} size={size} strokeWidth={1.8}>
      <Path d="M14.5 5.5 8 12l6.5 6.5" />
    </StrokeIcon>
  );
}

export function MoreIcon({ color, size = 18 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Circle cx="5" cy="12" r="1.6" fill={color} />
      <Circle cx="12" cy="12" r="1.6" fill={color} />
      <Circle cx="19" cy="12" r="1.6" fill={color} />
    </Svg>
  );
}

export function ChevronDownIcon({ color, size = 16 }: IconProps) {
  return (
    <StrokeIcon color={color} size={size} strokeWidth={1.9}>
      <Path d="m6 9 6 6 6-6" />
    </StrokeIcon>
  );
}

export function ChevronRightIcon({ color, size = 14 }: IconProps) {
  return (
    <StrokeIcon color={color} size={size} strokeWidth={2}>
      <Path d="m9 5.5 6.5 6.5L9 18.5" />
    </StrokeIcon>
  );
}

export function PreviousChapterIcon({ color, size = 18 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Rect x="5" y="5.5" width="2.2" height="13" rx="1.1" fill={color} />
      <Path
        d="M19 6.4v11.2a.7.7 0 0 1-1.09.59l-8.6-5.6a.7.7 0 0 1 0-1.18l8.6-5.6A.7.7 0 0 1 19 6.4Z"
        fill={color}
      />
    </Svg>
  );
}

export function NextChapterIcon({ color, size = 18 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Rect x="16.8" y="5.5" width="2.2" height="13" rx="1.1" fill={color} />
      <Path
        d="M5 6.4v11.2a.7.7 0 0 0 1.09.59l8.6-5.6a.7.7 0 0 0 0-1.18l-8.6-5.6A.7.7 0 0 0 5 6.4Z"
        fill={color}
      />
    </Svg>
  );
}

export function SectionsIcon({ color, size = 14 }: IconProps) {
  return (
    <StrokeIcon color={color} size={size} strokeWidth={1.8}>
      <Path d="M4 6.5h11M4 12h11M4 17.5h7" />
    </StrokeIcon>
  );
}

export function ChatIcon({ color, size = 14 }: IconProps) {
  return (
    <StrokeIcon color={color} size={size} strokeWidth={1.8}>
      <Path d="M20 11.5a7.5 7.5 0 0 1-7.5 7.5H8l-4 3v-4.4A7.5 7.5 0 0 1 4.5 4h8A7.5 7.5 0 0 1 20 11.5Z" />
      <Path d="M8.5 10.5h7M8.5 13.5h4.5" />
    </StrokeIcon>
  );
}

export function BookmarkIcon({
  color,
  size = 16,
  filled = false,
}: IconProps & { filled?: boolean }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        d="M7 3.5h10a1 1 0 0 1 1 1v16l-6-3.8-6 3.8v-16a1 1 0 0 1 1-1Z"
        fill={filled ? color : "none"}
        stroke={color}
        strokeWidth={1.7}
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export function KeyIcon({ color, size = 12 }: IconProps) {
  return (
    <StrokeIcon color={color} size={size} strokeWidth={1.9}>
      <Circle cx="8" cy="15.5" r="3.6" />
      <Path d="m10.6 13 7.9-7.9M15.4 8.2l2.4 2.4M17.8 5.8 20 8" />
    </StrokeIcon>
  );
}

export function ServerIcon({ color, size = 15 }: IconProps) {
  return (
    <StrokeIcon color={color} size={size} strokeWidth={1.7}>
      <Rect x="3.5" y="4" width="17" height="7" rx="2" />
      <Rect x="3.5" y="13" width="17" height="7" rx="2" />
      <Path d="M7 7.5h.01M7 16.5h.01" />
    </StrokeIcon>
  );
}

export function LockIcon({ color, size = 13 }: IconProps) {
  return (
    <StrokeIcon color={color} size={size} strokeWidth={1.7}>
      <Rect x="5" y="10.5" width="14" height="9.5" rx="2.2" />
      <Path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" />
    </StrokeIcon>
  );
}

export function CheckIcon({ color, size = 13 }: IconProps) {
  return (
    <StrokeIcon color={color} size={size} strokeWidth={3.2}>
      <Path d="m5.5 12.6 4.2 4.2L18.6 7.2" />
    </StrokeIcon>
  );
}

export function KeyboardIcon({ color, size = 18 }: IconProps) {
  return (
    <StrokeIcon color={color} size={size} strokeWidth={1.7}>
      <Rect x="3.5" y="7" width="17" height="10" rx="2" />
      <Path d="M7 10.5h.01M10.5 10.5h.01M14 10.5h.01M17.5 10.5h.01M7.5 14h9" />
    </StrokeIcon>
  );
}

export function TrashIcon({ color, size = 17 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M4.5 7h15M9.5 7V5.2a.8.8 0 0 1 .8-.8h3.4a.8.8 0 0 1 .8.8V7M6.8 7l.8 11.6a1.4 1.4 0 0 0 1.4 1.3h6a1.4 1.4 0 0 0 1.4-1.3L17.2 7M10.2 10.8v5.4M13.8 10.8v5.4"
        stroke={color}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={1.8}
      />
    </Svg>
  );
}

export function CloseIcon({ color, size = 18 }: IconProps) {
  return (
    <StrokeIcon color={color} size={size} strokeWidth={1.8}>
      <Path d="m6 6 12 12M18 6 6 18" />
    </StrokeIcon>
  );
}

export function CloseCircleIcon({ color, size = 16 }: IconProps) {
  return (
    <StrokeIcon color={color} size={size} strokeWidth={1.7}>
      <Circle cx="12" cy="12" r="8.5" />
      <Path d="m9.2 9.2 5.6 5.6M14.8 9.2l-5.6 5.6" />
    </StrokeIcon>
  );
}
