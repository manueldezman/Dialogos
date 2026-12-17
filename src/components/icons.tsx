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
