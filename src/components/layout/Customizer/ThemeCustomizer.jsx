import {
  AlignLeft,
  AlignRight,
  Expand,
  Layers,
  LayoutTemplate,
  Monitor,
  Moon,
  PanelLeft,
  PanelTop,
  Rows2,
  Rows3,
  Rows4,
  Shrink,
  Sparkles,
  Sun,
} from 'lucide-react';
import Badge from '@/components/common/Badge';
import Button from '@/components/common/Button';
import {
  COLOR_PRESETS,
  CONTAINERS,
  CUSTOM_COLOR_KEY,
  DENSITIES,
  DESIGNS,
  DIRECTIONS,
  LAYOUTS,
  THEME_MODES,
} from '@/config/theme.config';
import { useAppearance } from '@/hooks/useAppearance';
import CustomColorPicker from './CustomColorPicker';
import OptionGroup from './OptionGroup';
import styles from './Customizer.module.css';

const DESIGN_OPTIONS = [
  { value: DESIGNS.STUDIO, label: 'Studio', icon: Sparkles },
  { value: DESIGNS.GLASS, label: 'Glass', icon: Layers },
  { value: DESIGNS.CLASSIC, label: 'Classic', icon: LayoutTemplate },
];

const MODE_OPTIONS = [
  { value: THEME_MODES.LIGHT, label: 'Light', icon: Sun },
  { value: THEME_MODES.DARK, label: 'Dark', icon: Moon },
  { value: THEME_MODES.SYSTEM, label: 'System', icon: Monitor },
];

const DENSITY_OPTIONS = [
  { value: DENSITIES.COMPACT, label: 'Compact', icon: Rows4 },
  { value: DENSITIES.COMFORTABLE, label: 'Comfortable', icon: Rows3 },
  { value: DENSITIES.SPACIOUS, label: 'Spacious', icon: Rows2 },
];

const LAYOUT_OPTIONS = [
  { value: LAYOUTS.SIDEBAR, label: 'Sidebar', icon: PanelLeft },
  { value: LAYOUTS.TOP_NAV, label: 'Top Nav', icon: PanelTop },
];

const CONTAINER_OPTIONS = [
  { value: CONTAINERS.FLUID, label: 'Fluid', icon: Expand },
  { value: CONTAINERS.BOXED, label: 'Boxed', icon: Shrink },
];

const DIRECTION_OPTIONS = [
  { value: DIRECTIONS.LTR, label: 'LTR', icon: AlignLeft },
  { value: DIRECTIONS.RTL, label: 'RTL', icon: AlignRight },
];

/**
 * Appearance controls shared by the header "Customize" drawer and the Settings page.
 * Every change applies instantly and is remembered on this device.
 */
const ThemeCustomizer = ({ showPreview = true }) => {
  const { appearance, theme, contrastAdjusted, setMode, update } = useAppearance();

  const colorOptions = [
    ...COLOR_PRESETS.map((preset) => ({
      value: preset.key,
      label: preset.label,
      swatch: preset.value,
    })),
    { value: CUSTOM_COLOR_KEY, label: 'Custom', swatch: appearance.customColor },
  ];

  return (
    <div className={styles.customizer}>
      <OptionGroup
        legend="Design"
        name="appearance-design"
        value={appearance.design}
        onChange={(design) => update({ design })}
        options={DESIGN_OPTIONS}
      />
      <OptionGroup
        legend="Theme"
        name="appearance-mode"
        value={appearance.mode}
        onChange={setMode}
        options={MODE_OPTIONS}
      />

      <div className={styles.colorSection}>
        <OptionGroup
          legend="Color"
          name="appearance-color"
          value={appearance.color}
          onChange={(color) => update({ color })}
          options={colorOptions}
        />
        {appearance.color === CUSTOM_COLOR_KEY && (
          <CustomColorPicker
            value={appearance.customColor}
            onChange={(customColor) => update({ customColor })}
            contrastAdjusted={contrastAdjusted}
            theme={theme}
          />
        )}
        {showPreview && (
          <div className={styles.preview} aria-label="Colour preview">
            <Button size="sm">Primary</Button>
            <Button size="sm" variant="secondary">
              Secondary
            </Button>
            <Badge variant="primary" dot>
              Active
            </Badge>
            <a
              href="#preview"
              className={styles.previewLink}
              onClick={(event) => event.preventDefault()}
            >
              Link
            </a>
          </div>
        )}
      </div>

      <OptionGroup
        legend="Density"
        name="appearance-density"
        value={appearance.density}
        onChange={(density) => update({ density })}
        options={DENSITY_OPTIONS}
      />
      <OptionGroup
        legend="Layout"
        name="appearance-layout"
        value={appearance.layout}
        onChange={(layout) => update({ layout })}
        options={LAYOUT_OPTIONS}
        columns={2}
      />
      <OptionGroup
        legend="Container"
        name="appearance-container"
        value={appearance.container}
        onChange={(container) => update({ container })}
        options={CONTAINER_OPTIONS}
        columns={2}
      />
      <OptionGroup
        legend="Direction"
        name="appearance-direction"
        value={appearance.direction}
        onChange={(direction) => update({ direction })}
        options={DIRECTION_OPTIONS}
        columns={2}
      />
    </div>
  );
};

export default ThemeCustomizer;
