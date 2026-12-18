import { HugeiconsIcon, type HugeiconsIconProps } from "@hugeicons/react";
import {
  Add01Icon,
  Analytics01Icon,
  ArrowDown01Icon,
  ArrowDownRight01Icon,
  ArrowExpand01Icon,
  ArrowLeft02Icon,
  ArrowReloadHorizontalIcon,
  ArrowRight01Icon,
  ArrowRight02Icon,
  ArrowUp02Icon,
  ArrowUpRight01Icon,
  Cancel01Icon,
  CircleIcon,
  CodeSquareIcon,
  ColorPickerIcon,
  CommandLineIcon,
  Comment01Icon,
  Copy01Icon,
  Cursor01Icon,
  File01Icon,
  FileUploadIcon,
  FilterHorizontalIcon,
  FingerPrintIcon,
  FlashIcon,
  Folder01Icon,
  FullScreenIcon,
  GitBranchIcon,
  Globe02Icon,
  HandIcon,
  Home01Icon,
  Image01Icon,
  InformationCircleIcon,
  Key01Icon,
  Layers01Icon,
  LayoutGridIcon,
  Link01Icon,
  Loading03Icon,
  LockIcon,
  Mail01Icon,
  Menu01Icon,
  MinusSignIcon,
  Moon02Icon,
  MoreHorizontalIcon,
  PenTool02Icon,
  PlayIcon,
  QuoteDownIcon,
  RedoIcon,
  Rocket01Icon,
  Search01Icon,
  SecurityCheckIcon,
  SentIcon,
  Settings01Icon,
  ShapesIcon,
  Share08Icon,
  SourceCodeIcon,
  SparklesIcon,
  SquareIcon,
  SquareUnlock02Icon,
  StarIcon,
  Sun03Icon,
  TextIcon,
  Tick02Icon,
  UndoIcon,
  UnfoldMoreIcon,
  UserGroupIcon,
  ViewIcon,
  ViewOffSlashIcon,
} from "@hugeicons/core-free-icons";

export type IconProps = Omit<HugeiconsIconProps, "icon" | "strokeWidth"> & {
  strokeWidth?: number | string;
};

function icon(glyph: HugeiconsIconProps["icon"], name: string) {
  function Icon({ strokeWidth = 1.75, ...props }: IconProps) {
    return <HugeiconsIcon icon={glyph} strokeWidth={Number(strokeWidth)} {...props} />;
  }
  Icon.displayName = name;
  return Icon;
}

export const ArrowDownRight = icon(ArrowDownRight01Icon, "ArrowDownRight");
export const ArrowLeft = icon(ArrowLeft02Icon, "ArrowLeft");
export const ArrowRight = icon(ArrowRight02Icon, "ArrowRight");
export const ArrowUp = icon(ArrowUp02Icon, "ArrowUp");
export const ArrowUpRight = icon(ArrowUpRight01Icon, "ArrowUpRight");
export const BarChart3 = icon(Analytics01Icon, "BarChart3");
export const Check = icon(Tick02Icon, "Check");
export const ChevronDown = icon(ArrowDown01Icon, "ChevronDown");
export const ChevronRight = icon(ArrowRight01Icon, "ChevronRight");
export const ChevronsUpDown = icon(UnfoldMoreIcon, "ChevronsUpDown");
export const Circle = icon(CircleIcon, "Circle");
export const Code2 = icon(SourceCodeIcon, "Code2");
export const Copy = icon(Copy01Icon, "Copy");
export const Comment = icon(Comment01Icon, "Comment");
export const Eye = icon(ViewIcon, "Eye");
export const EyeOff = icon(ViewOffSlashIcon, "EyeOff");
export const FileText = icon(File01Icon, "FileText");
export const FileUp = icon(FileUploadIcon, "FileUp");
export const Fingerprint = icon(FingerPrintIcon, "Fingerprint");
export const FolderKanban = icon(Folder01Icon, "FolderKanban");
export const GitBranch = icon(GitBranchIcon, "GitBranch");
export const Globe = icon(Globe02Icon, "Globe");
export const Hand = icon(HandIcon, "Hand");
export const Home = icon(Home01Icon, "Home");
export const ImageIcon = icon(Image01Icon, "ImageIcon");
export const Info = icon(InformationCircleIcon, "Info");
export const KeyRound = icon(Key01Icon, "KeyRound");
export const Layers = icon(Layers01Icon, "Layers");
export const LayoutGrid = icon(LayoutGridIcon, "LayoutGrid");
export const Link = icon(Link01Icon, "Link");
export const Loader2 = icon(Loading03Icon, "Loader2");
export const Lock = icon(LockIcon, "Lock");
export const Mail = icon(Mail01Icon, "Mail");
export const Maximize = icon(FullScreenIcon, "Maximize");
export const Maximize2 = icon(ArrowExpand01Icon, "Maximize2");
export const Menu = icon(Menu01Icon, "Menu");
export const Minus = icon(MinusSignIcon, "Minus");
export const Moon = icon(Moon02Icon, "Moon");
export const MoreHorizontal = icon(MoreHorizontalIcon, "MoreHorizontal");
export const MousePointer2 = icon(Cursor01Icon, "MousePointer2");
export const Pen = icon(PenTool02Icon, "Pen");
export const Pipette = icon(ColorPickerIcon, "Pipette");
export const Play = icon(PlayIcon, "Play");
export const Plus = icon(Add01Icon, "Plus");
export const Quote = icon(QuoteDownIcon, "Quote");
export const Redo = icon(RedoIcon, "Redo");
export const Rocket = icon(Rocket01Icon, "Rocket");
export const RotateCcw = icon(ArrowReloadHorizontalIcon, "RotateCcw");
export const Search = icon(Search01Icon, "Search");
export const Send = icon(SentIcon, "Send");
export const Settings = icon(Settings01Icon, "Settings");
export const Shapes = icon(ShapesIcon, "Shapes");
export const Share2 = icon(Share08Icon, "Share2");
export const ShieldCheck = icon(SecurityCheckIcon, "ShieldCheck");
export const SlidersHorizontal = icon(FilterHorizontalIcon, "SlidersHorizontal");
export const Sparkles = icon(SparklesIcon, "Sparkles");
export const Square = icon(SquareIcon, "Square");
export const SquareCode = icon(CodeSquareIcon, "SquareCode");
export const Star = icon(StarIcon, "Star");
export const Sun = icon(Sun03Icon, "Sun");
export const Terminal = icon(CommandLineIcon, "Terminal");
export const Type = icon(TextIcon, "Type");
export const Undo = icon(UndoIcon, "Undo");
export const Unlock = icon(SquareUnlock02Icon, "Unlock");
export const Users = icon(UserGroupIcon, "Users");
export const X = icon(Cancel01Icon, "X");
export const Zap = icon(FlashIcon, "Zap");
