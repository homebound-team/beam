import type { Meta } from "@storybook/react-vite";
import { Icon as IconComponent, type IconProps } from "src";
import { Css, Palette } from "src/Css";

export default {
  title: "Components/Icon",
  component: IconComponent,
  args: { color: "currentColor" },
  argTypes: {
    color: {
      control: {
        type: "select",
        labels: Object.fromEntries(Object.entries(Palette).map(([key, value]) => [value, key])),
      },
    },
  },
  parameters: { controls: { exclude: ["xss", "icon", "inc"] } },
} as Meta<IconProps>;

export const Icon = (props: IconProps) => {
  const actionIcons: IconProps["icon"][] = [
    "x",
    "loader",
    "linkExternal",
    "link",
    "unlink",
    "upload",
    "download",
    "checkboxChecked",
    "checkbox",
    "check",
    "search",
    "searchBadged",
    "comment",
    "commentFilled",
    "plus",
    "minus",
    "pencil",
    "cloudUpload",
    "toggleOn",
    "trash",
    "refresh",
    "eyeball",
    "thumbsUp",
    "verticalDots",
    "star",
    "starFilled",
    "aiStar",
    "aiStarMono",
    "cloudSave",
    "attachment",
    "archive",
    "unarchive",
    "duplicate",
    "filter",
    "filterBadged",
    "columns",
    "columnsBadged",
    "expand",
    "collapse",
    "undoCircle",
    "undo",
    "restore",
    "drag",
    "move",
    "merge",
    "add",
    "remove",
    "pin",
    "impersonate",
    "condition",
  ];
  const alertIcons: IconProps["icon"][] = [
    "errorCircle",
    "checkCircle",
    "infoCircle",
    "helpCircle",
    "error",
    "xCircle",
    "flag",
    "outlineFlag",
    "circle",
    "checkCircleFilled",
    "loaderCircle",
    "circleOutline",
    "time",
  ];
  const arrowIcons: IconProps["icon"][] = [
    "chevronsDown",
    "chevronsRight",
    "sortUp",
    "sortDown",
    "chevronDown",
    "chevronUp",
    "chevronLeft",
    "chevronRight",
    "arrowLeft",
    "arrowBack",
    "arrowUp",
    "arrowDown",
    "arrowRight",
    "menuClose",
    "menuOpen",
    "arrowFromBottom",
    "arrowFromLeft",
    "arrowFromRight",
    "arrowFromTop",
    "triangleLeft",
    "triangleRight",
    "triangleUp",
    "triangleDown",
    "subDirectoryRight",
    "swap",
    "ordering",
  ];
  const mediaIcons: IconProps["icon"][] = [
    "camera",
    "email",
    "fileBlank",
    "folder",
    "image",
    "file",
    "images",
    "openBook",
    "television",
    "monitor",
  ];
  const miscIcons: IconProps["icon"][] = [
    "inbox",
    "dollar",
    "userCircle",
    "calendar",
    "calendarError",
    "calendarX",
    "bell",
    "customize",
    "leaf",
    "floorPlan",
    "chair",
    "bolt",
    "changeEvent",
    "nested",
    "estimate",
    "commentItem",
    "todo",
    "projectItem",
    "bill",
    "commitment",
    "document",
    "budgetReallocation",
    "cog",
    "abacus",
    "hardHat",
    "wrench",
    "task",
    "checklistComplete",
    "checklistNotComplete",
    "criticalPath",
    "faucet",
    "bed",
    "sqFeet",
    "squareFootage",
    "ruler",
    "palette",
    "bath",
    "car",
    "basement",
    "cube",
    "cubeDashed",
    "cart",
    "programChange",
    "architectural",
    "structural",
    "mep",
    "designPackage",
    "updateDesignPackage",
    "exteriorStyle",
    "lockOpen",
    "lockClosed",
    "map",
    "mapGlobe",
    "region",
    "history",
    "buildings",
    "market",
    "buildingHouse",
    "community",
    "subdivision",
    "lot",
    "structure",
    "house",
    "houseFilled",
    "single",
    "linked",
    "package",
    "dinner",
    "connect",
  ];
  const navigationIcons: IconProps["icon"][] = [
    "projects",
    "tasks",
    "finances",
    "templates",
    "tradePartners",
    "menu",
    "tile",
    "list",
  ];
  const weatherIcons: IconProps["icon"][] = [
    "fog",
    "cloudy",
    "hail",
    "ice",
    "partlyCloudy",
    "rain",
    "snow",
    "sunny",
    "thunderstorms",
    "windy",
  ];

  return (
    <div css={Css.gray900.$}>
      <h1 css={Css.xl2.$}>Actions</h1>
      <ul css={Css.dg.gtc("repeat(5, 1fr)").gap3.add("listStyle", "none").$}>
        {actionIcons.map((icon, i) => (
          <li key={icon} css={Css.xs.df.aic.fdc.gap1.$}>
            <IconComponent icon={icon} data-testid={icon} id={icon} color={props.color} />
            {icon}
          </li>
        ))}
      </ul>
      <h1 css={Css.xl2.$}>Alerts</h1>
      <ul css={Css.dg.gtc("repeat(5, 1fr)").gap3.add("listStyle", "none").$}>
        {alertIcons.map((icon, i) => (
          <li key={icon} css={Css.xs.df.aic.fdc.gap1.$}>
            <IconComponent icon={icon} data-testid={icon} id={icon} color={props.color} />
            {icon}
          </li>
        ))}
      </ul>
      <h1 css={Css.xl2.$}>Arrows</h1>
      <ul css={Css.dg.gtc("repeat(4, 1fr)").gap3.add("listStyle", "none").$}>
        {arrowIcons.map((icon, i) => (
          <li key={icon} css={Css.xs.df.aic.fdc.gap1.$}>
            <IconComponent icon={icon} data-testid={icon} id={icon} color={props.color} />
            {icon}
          </li>
        ))}
      </ul>
      <h1 css={Css.xl2.$}>Media</h1>
      <ul css={Css.dg.gtc("repeat(4, 1fr)").gap3.add("listStyle", "none").$}>
        {mediaIcons.map((icon, i) => (
          <li key={icon} css={Css.xs.df.aic.fdc.gap1.$}>
            <IconComponent icon={icon} data-testid={icon} id={icon} color={props.color} />
            {icon}
          </li>
        ))}
      </ul>
      <h1 css={Css.xl2.$}>Misc</h1>
      <ul css={Css.dg.gtc("repeat(4, 1fr)").gap3.add("listStyle", "none").$}>
        {miscIcons.map((icon, i) => (
          <li key={icon} css={Css.xs.df.aic.fdc.gap1.$}>
            <IconComponent icon={icon} data-testid={icon} id={icon} color={props.color} />
            {icon}
          </li>
        ))}
      </ul>
      <h1 css={Css.xl2.$}>Navigation</h1>
      <ul css={Css.dg.gtc("repeat(4, 1fr)").gap3.add("listStyle", "none").$}>
        {navigationIcons.map((icon, i) => (
          <li key={icon} css={Css.xs.df.aic.fdc.gap1.$}>
            <IconComponent icon={icon} data-testid={icon} id={icon} color={props.color} />
            {icon}
          </li>
        ))}
      </ul>
      <h1 css={Css.xl2.$}>Weather</h1>
      <ul css={Css.dg.gtc("repeat(5, 1fr)").gap3.add("listStyle", "none").$}>
        {weatherIcons.map((icon, i) => (
          <li key={icon} css={Css.xs.df.aic.fdc.gap1.$}>
            <IconComponent icon={icon} data-testid={icon} id={icon} color={props.color} />
            {icon}
          </li>
        ))}
      </ul>
    </div>
  );
};

export function ColorAndBgColor() {
  const examples: Array<Pick<IconProps, "icon" | "color" | "bgColor"> & { label: string }> = [
    { label: "Star / yellow bg", icon: "starFilled", color: Palette.Yellow700, bgColor: Palette.Gray200 },
    { label: "Warning / red bg", icon: "error", color: Palette.Red700, bgColor: Palette.Red100 },
    { label: "House / blue bg", icon: "houseFilled", color: Palette.Blue700, bgColor: Palette.Blue100 },
    { label: "Map / green bg", icon: "mapGlobe", color: Palette.Green700, bgColor: Palette.Green100 },
  ];

  return (
    <div css={Css.p2.df.fdc.gap3.$}>
      <h1 css={Css.xl2.$}>Icon color and background examples</h1>
      <div css={Css.dg.gtc("repeat(2, minmax(220px, 1fr))").gap3.$}>
        {examples.map((example) => (
          <div key={example.label} css={Css.df.aic.gap2.p1.br8.bgGray100.$}>
            <IconComponent icon={example.icon} color={example.color} bgColor={example.bgColor} inc={4} />
            <div css={Css.df.fdc.gap1.$}>
              <div css={Css.smSb.$}>{example.label}</div>
              <div css={Css.xs.gray700.$}>
                color={example.color}, bgColor={example.bgColor}
              </div>
            </div>
          </div>
        ))}
      </div>

      <div css={Css.df.aic.gap2.p1.br8.bgGray900.gray200.$}>
        <IconComponent icon="buildings" color="currentColor" bgColor={Palette.Gray700} inc={4} />
        <div css={Css.sm.$}>currentColor inherits from container text color</div>
      </div>
    </div>
  );
}
