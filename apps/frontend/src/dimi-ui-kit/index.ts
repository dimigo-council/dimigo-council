/**
 * DIMI UI KIT for React — theme, text styles, icons, brand marks, atoms and molecules,
 * copied from the kit's Figma file (wCj7sYTqdRcF8znZ3l0dEn). Styled with styled-components.
 *
 * Wrap the app once:
 *   <KitThemeProvider>
 *     <KitGlobalStyle />
 *     …
 *   </KitThemeProvider>
 *
 * Regenerate after the kit changes:
 *   node scripts/gen-kit-tokens.mjs && npx prettier --write src/dimi-ui-kit/theme.generated.ts
 *   node scripts/gen-kit-assets.mjs <kit-assets.json from the "DIMI Kit Export" plugin>
 */
export {
  createKitTheme,
  textStyle,
  type KitTheme,
  type KitMode,
  type KitColors,
  type KitTextStyle,
} from './theme';
export {
  KitThemeProvider,
  type KitThemeProviderProps,
} from './KitThemeProvider';
export { useKitTheme, type KitThemeControls } from './KitThemeContext';
export { KitGlobalStyle } from './GlobalStyle';
export { Text } from './Text';
export { IconSize } from './IconSize';
export { interactive, resetButton, type InteractiveOptions } from './styles';
export { Icon, IconSvg, type IconProps } from './Icon';
export type { KitIcon } from './icon-type';
// Icons are separate named exports: import { iconSearch } from './dimi-ui-kit/icons'.
export {
  BrandMark,
  LogoCouncil,
  SymbolCouncil,
  SymbolDimigo,
  SymbolDimigoin,
  type BrandMarkProps,
} from './Brand';
export {
  Button,
  ButtonRoot,
  TextButton,
  IconButton,
  buttonStyles,
  textButtonStyles,
  type ButtonLook,
  type TextButtonLook,
  type ButtonProps,
  type TextButtonProps,
  type IconButtonProps,
} from './Button';
export {
  Badge,
  BadgeRoot,
  Chip,
  chipStyles,
  type ChipLook,
  type BadgeProps,
  type ChipProps,
} from './Badge';
export {
  Input,
  InputBox,
  InputControl,
  TextArea,
  TextAreaControl,
  inputBoxStyles,
  inputFieldStyles,
  type InputBoxLook,
  type InputProps,
  type TextAreaProps,
} from './Input';
export {
  Control,
  ControlRoot,
  controlStyles,
  controlCheckedStyles,
  type ControlLook,
  type ControlProps,
  type ControlType,
} from './Control';
export {
  Avatar,
  AvatarRoot,
  Divider,
  Option,
  OptionRoot,
  PickCardSub,
  pickCardStyles,
  pickedCardStyles,
  Segment,
  SegmentRoot,
  segmentStyles,
  segmentSelectedStyles,
  type SegmentLook,
  type AvatarProps,
  type DividerProps,
  type OptionProps,
  type SegmentProps,
} from './Misc';
export {
  SegmentedControl,
  segmentedTrackStyles,
  OptionPicker,
  ChoiceItem,
  InputField,
  InputFieldDouble,
  RequiredMark,
  PageHeader,
  SectionHeader,
  ValueItem,
  ListItem,
  ButtonGroup,
  type SegmentedControlProps,
  type OptionPickerProps,
  type ChoiceItemProps,
  type InputFieldProps,
  type InputFieldDoubleProps,
  type PageHeaderProps,
  type SectionHeaderProps,
  type ValueItemProps,
  type ListItemProps,
  type ButtonGroupProps,
} from './Molecules';
export { SkeletonBar } from './Skeleton';
export {
  Menu,
  MenuItem,
  Dropdown,
  DropdownBox,
  menuStyles,
  menuItemStyles,
  selectArrowStyles,
  selectPickerStyles,
  type MenuItemProps,
  type DropdownProps,
} from './Dropdown';
export {
  Calendar,
  TimePicker,
  DateTimeInput,
  type CalendarProps,
  type DateRange,
  type TimePickerProps,
  type DateTimeInputProps,
} from './DateTime';
export { Slider, type SliderProps } from './Slider';
export {
  ProgressBar,
  Timeline,
  Stepper,
  Breadcrumb,
  type ProgressState,
  type ProgressBarProps,
  type TimelineItem,
  type StepperItem,
  type BreadcrumbItem,
} from './Progress';
export {
  Toast,
  Banner,
  Modal,
  type ToastProps,
  type BannerProps,
  type ModalProps,
} from './Feedback';
