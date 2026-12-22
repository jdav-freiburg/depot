import ComponentTypes from "@theme-original/NavbarItem/ComponentTypes";
import VersionPicker from "@site/src/theme/NavbarItem/VersionPicker";

// Registers `type: "custom-versionPicker"` for themeConfig.navbar.items.
export default {
  ...ComponentTypes,
  "custom-versionPicker": VersionPicker,
};
