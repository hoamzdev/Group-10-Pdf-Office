import {
  createTheme,
  MantineColorsTuple,
  MantineTheme,
  MantineThemeComponent,
  type CSSVariablesResolver,
} from "@mantine/core";

const primary: MantineColorsTuple = [
  "var(--color-primary-50)",
  "var(--color-primary-100)",
  "var(--color-primary-200)",
  "var(--color-primary-300)",
  "var(--color-primary-400)",
  "var(--color-primary-500)",
  "var(--color-primary-600)",
  "var(--color-primary-700)",
  "var(--color-primary-800)",
  "var(--color-primary-900)",
];

const green: MantineColorsTuple = [
  "var(--color-green-50)",
  "var(--color-green-100)",
  "var(--color-green-200)",
  "var(--color-green-300)",
  "var(--color-green-400)",
  "var(--color-green-500)",
  "var(--color-green-600)",
  "var(--color-green-700)",
  "var(--color-green-800)",
  "var(--color-green-900)",
];

const yellow: MantineColorsTuple = [
  "var(--color-yellow-50)",
  "var(--color-yellow-100)",
  "var(--color-yellow-200)",
  "var(--color-yellow-300)",
  "var(--color-yellow-400)",
  "var(--color-yellow-500)",
  "var(--color-yellow-600)",
  "var(--color-yellow-700)",
  "var(--color-yellow-800)",
  "var(--color-yellow-900)",
];

const red: MantineColorsTuple = [
  "var(--color-red-50)",
  "var(--color-red-100)",
  "var(--color-red-200)",
  "var(--color-red-300)",
  "var(--color-red-400)",
  "var(--color-red-500)",
  "var(--color-red-600)",
  "var(--color-red-700)",
  "var(--color-red-800)",
  "var(--color-red-900)",
];

const gray: MantineColorsTuple = [
  "var(--color-gray-50)",
  "var(--color-gray-100)",
  "var(--color-gray-200)",
  "var(--color-gray-300)",
  "var(--color-gray-400)",
  "var(--color-gray-500)",
  "var(--color-gray-600)",
  "var(--color-gray-700)",
  "var(--color-gray-800)",
  "var(--color-gray-900)",
];

function fourShadeTuple(hue: string): MantineColorsTuple {
  const light = `var(--color-${hue}-light)`;
  const border = `var(--color-${hue}-border)`;
  const base = `var(--color-${hue})`;
  const dark = `var(--color-${hue}-dark)`;
  return [light, light, border, border, base, base, base, dark, dark, dark];
}

const amber = fourShadeTuple("amber");
const purple = fourShadeTuple("purple");

const dark: MantineColorsTuple = [
  "#f4f4f5", // dark-0  — primary text on dark bg (zinc-100)
  "#a1a1aa", // dark-1  — secondary text (zinc-200)
  "#71717a", // dark-2  — muted text / icons (zinc-300)
  "#52525b", // dark-3  — subtle text / dividers (zinc-400)
  "#2a2a2e", // dark-4  — elevated surface / selected bg (zinc-650)
  "#202023", // dark-5  — card / panel surface (zinc-775)
  "#18181b", // dark-6  — toolbar / sidebar bg (zinc-800)
  "#0f0f10", // dark-7  — page background (zinc-950)
  "#070708", // dark-8  — deeper than the reachable surfaces
  "#050506", // dark-9  — deepest
];

const accessibleColorSlots = {
  
  "--mantine-color-anchor": "var(--c-accent-text)",
  "--mantine-color-primary-light-color": "var(--c-accent-text)",
  "--mantine-color-blue-light-color": "var(--c-accent-text)",
  "--mantine-color-red-light-color": "var(--color-red-dark)",
  "--mantine-color-green-light-color": "var(--color-green-dark)",
  "--mantine-color-yellow-light-color": "var(--color-amber-dark)",
  "--mantine-color-amber-light-color": "var(--color-amber-dark)",
  "--mantine-color-purple-light-color": "var(--color-purple-dark)",

  "--mantine-color-orange-light-color": "var(--color-amber-dark)",
  "--mantine-color-grape-light-color": "var(--color-purple-dark)",
  "--mantine-color-teal-light-color": "var(--color-green-dark)",
  "--mantine-color-cyan-light-color": "var(--c-accent-text)",

  "--mantine-color-dimmed": "var(--c-text-muted)",
  
  "--mantine-color-placeholder": "var(--c-text-subtle)",

  "--mantine-color-gray-light-color": "var(--c-text-muted)",
  "--mantine-color-error": "var(--color-red-dark)",
  "--mantine-color-red-text": "var(--color-red-dark)",
  "--mantine-color-green-text": "var(--color-green-dark)",
  "--mantine-color-orange-text": "var(--color-amber-dark)",
  "--mantine-color-amber-text": "var(--color-amber-dark)",
  "--mantine-color-purple-text": "var(--color-purple-dark)",
  "--mantine-color-blue-text": "var(--c-accent-text)",
  "--mantine-color-blue-filled": "var(--c-accent-solid)",
  "--mantine-color-green-filled-hover": "var(--c-success-solid)",
  "--mantine-color-orange-filled": "var(--p-amber-700)",
  "--mantine-color-green-filled": "var(--p-green-700)",
  "--mantine-color-yellow-filled": "var(--p-amber-700)",
  "--mantine-color-amber-filled": "var(--c-warning-solid)",
  "--mantine-color-purple-filled": "var(--c-accent-solid)",

  "--mantine-color-red-outline": "var(--color-red-dark)",
  "--mantine-color-green-outline": "var(--color-green-dark)",
  "--mantine-color-teal-outline": "var(--color-green-dark)",
  "--mantine-color-orange-outline": "var(--color-amber-dark)",
  "--mantine-color-yellow-outline": "var(--color-amber-dark)",
  "--mantine-color-amber-outline": "var(--color-amber-dark)",
  "--mantine-color-purple-outline": "var(--color-purple-dark)",
  "--mantine-color-blue-outline": "var(--c-accent-text)",
  "--mantine-color-primary-outline": "var(--c-accent-text)",
  "--mantine-color-teal-filled": "var(--p-green-700)",
  "--mantine-color-gray-filled": "var(--p-gray-600)",
} as const;

export const appCssVariablesResolver: CSSVariablesResolver = () => ({
  variables: {},
  light: {
    ...accessibleColorSlots,
    
    "--mantine-color-indigo-light-color": "var(--p-indigo-600)",
  },
  dark: {
    ...accessibleColorSlots,
    "--mantine-color-indigo-light-color": "var(--p-indigo-300)",

    "--mantine-color-orange-0": "var(--color-yellow-50)",
    "--mantine-color-orange-1": "var(--color-yellow-100)",
    "--mantine-color-grape-0": "var(--color-purple-light)",
    "--mantine-color-indigo-0": "var(--color-primary-50)",
    "--mantine-color-cyan-0": "var(--color-primary-50)",
  },
});

export const mantineTheme = createTheme({
  
  primaryColor: "primary",

  colors: {
    primary,

    blue: primary,
    teal: green,
    red,
    green,
    yellow,
    amber,
    purple,
    gray,
    dark,
  },

  spacing: {
    xs: "var(--space-xs)",
    sm: "var(--space-sm)",
    md: "var(--space-md)",
    lg: "var(--space-lg)",
    xl: "var(--space-xl)",
  },

  radius: {
    xs: "var(--radius-xs)",
    sm: "var(--radius-sm)",
    md: "var(--radius-md)",
    lg: "var(--radius-lg)",
    xl: "var(--radius-xl)",
  },

  shadows: {
    xs: "var(--shadow-xs)",
    sm: "var(--shadow-sm)",
    md: "var(--shadow-md)",
    lg: "var(--shadow-lg)",
    xl: "var(--shadow-xl)",
  },

  other: {
    crop: {
      overlayBorder: "var(--color-primary-500)",
      overlayBackground: "rgba(59, 130, 246, 0.1)", // Blue with 10% opacity
      handleColor: "var(--color-primary-500)",
      handleBorder: "var(--c-surface)",
    },
  },

  components: {

    Anchor: {
      styles: {
        root: {

          color: "var(--c-accent-text)",
        },
      },
    },
    CloseButton: {
      defaultProps: { "aria-label": "Close" },
    },
    ColorInput: {

      defaultProps: {
        eyeDropperButtonProps: {
          "aria-label": "Pick a colour from the screen",
        },
      },
    },
    Drawer: {
      defaultProps: { closeButtonProps: { "aria-label": "Close" } },
    },
    Button: {
      styles: {
        root: {
          fontWeight: "var(--font-weight-medium)",
          transition: "all 0.2s ease",
        },
      },
      variants: {
        
        pdfTool: (_theme: MantineTheme) => ({
          root: {
            backgroundColor: "var(--c-surface)",
            border: "1px solid var(--c-border)",
            color: "var(--c-text)",
            "&:hover": {
              backgroundColor: "var(--c-hover)",
              borderColor: "var(--color-primary-500)",
            },
          },
        }),
      },
    } as MantineThemeComponent,

    Paper: {
      styles: {
        root: {
          backgroundColor: "var(--c-surface)",
          border: "1px solid var(--c-border-subtle)",
        },
      },
    },

    Card: {
      styles: {
        root: {
          backgroundColor: "var(--c-surface)",
          border: "1px solid var(--c-border-subtle)",
          boxShadow: "var(--shadow-sm)",
        },
      },
    },

    Code: {
      styles: {
        root: {
          backgroundColor: "var(--color-gray-100)",
          color: "var(--c-text)",
        },
      },
    },

    Textarea: {
      styles: (_theme: MantineTheme) => ({
        input: {
          backgroundColor: "var(--c-surface)",
          borderColor: "var(--c-border)",
          color: "var(--c-text)",
          "&:focus": {
            borderColor: "var(--color-primary-500)",
            boxShadow: "0 0 0 1px var(--color-primary-500)",
          },
        },
        label: {
          color: "var(--c-text-muted)",
          fontWeight: "var(--font-weight-medium)",
        },
      }),
    },

    TextInput: {
      styles: (_theme: MantineTheme) => ({
        input: {
          backgroundColor: "var(--c-surface)",
          borderColor: "var(--c-border)",
          color: "var(--c-text)",
          "&:focus": {
            borderColor: "var(--color-primary-500)",
            boxShadow: "0 0 0 1px var(--color-primary-500)",
          },
        },
        label: {
          color: "var(--c-text-muted)",
          fontWeight: "var(--font-weight-medium)",
        },
      }),
    },

    PasswordInput: {
      styles: (_theme: MantineTheme) => ({
        input: {
          backgroundColor: "var(--c-surface)",
          borderColor: "var(--c-border)",
          color: "var(--c-text)",
          "&:focus": {
            borderColor: "var(--color-primary-500)",
            boxShadow: "0 0 0 1px var(--color-primary-500)",
          },
        },
        label: {
          color: "var(--c-text-muted)",
          fontWeight: "var(--font-weight-medium)",
        },
      }),
    },

    Select: {
      styles: {
        input: {
          backgroundColor: "var(--c-surface)",
          borderColor: "var(--c-border)",
          color: "var(--c-text)",
          "&:focus": {
            borderColor: "var(--color-primary-500)",
            boxShadow: "0 0 0 1px var(--color-primary-500)",
          },
        },
        label: {
          color: "var(--c-text-muted)",
          fontWeight: "var(--font-weight-medium)",
        },
        dropdown: {
          backgroundColor: "var(--c-surface)",
          borderColor: "var(--c-border-subtle)",
          boxShadow: "var(--shadow-lg)",
        },
        option: {
          color: "var(--c-text)",
          "--combobox-option-hover": "var(--c-hover)",
          "--combobox-option-selected": "var(--color-primary-100)",
        },
      },
    },

    MultiSelect: {
      styles: {
        input: {
          backgroundColor: "var(--c-surface)",
          borderColor: "var(--c-border)",
          color: "var(--c-text)",
          "&:focus": {
            borderColor: "var(--color-primary-500)",
            boxShadow: "0 0 0 1px var(--color-primary-500)",
          },
        },
        label: {
          color: "var(--c-text-muted)",
          fontWeight: "var(--font-weight-medium)",
        },
        dropdown: {
          backgroundColor: "var(--c-surface)",
          borderColor: "var(--c-border-subtle)",
          boxShadow: "var(--shadow-lg)",
        },
        option: {
          color: "var(--c-text)",
          "--combobox-option-hover": "var(--c-hover)",
          "--combobox-option-selected": "var(--color-primary-100)",
        },
      },
    },
    Tooltip: {
      styles: {
        tooltip: {
          backgroundColor:
            "color-mix( in srgb, var(--c-primary) 12%, var(--c-surface) )",
          color: "var(--c-text)",
          border: "1px solid var(--tooltip-border)",
          fontSize: "0.75rem",
          fontWeight: "500",
          boxShadow: "var(--shadow-md)",
          borderRadius: "var(--radius-sm)",
        },
      },
    },

    Checkbox: {
      styles: {
        input: {
          borderColor: "var(--c-border)",
          "&:checked": {
            backgroundColor: "var(--color-primary-500)",
            borderColor: "var(--color-primary-500)",
          },
        },
        label: {
          color: "var(--c-text)",
        },
      },
    },

    Slider: {
      styles: {
        track: {
          backgroundColor: "var(--c-surface-sunken)",
        },
        bar: {
          backgroundColor: "var(--color-primary-500)",
        },
        thumb: {
          backgroundColor: "var(--color-primary-500)",
          borderColor: "var(--color-primary-500)",
        },
        mark: {
          borderColor: "var(--c-border)",
        },
        markLabel: {
          color: "var(--c-text-subtle)",
        },
      },
    },

    Modal: {
      defaultProps: { closeButtonProps: { "aria-label": "Close" } },
      styles: {
        content: {
          backgroundColor: "var(--c-surface)",
          border: "1px solid var(--c-border-subtle)",
          boxShadow: "var(--shadow-xl)",
        },
        header: {
          backgroundColor: "var(--c-surface)",
          borderBottom: "1px solid var(--c-border-subtle)",
        },
        title: {
          color: "var(--c-text)",
          fontWeight: "var(--font-weight-semibold)",
        },
      },
    },

    Notification: {
      styles: {
        root: {
          backgroundColor: "var(--c-surface)",
          border: "1px solid var(--c-border-subtle)",
          boxShadow: "var(--shadow-lg)",
        },
        title: {
          color: "var(--c-text)",
        },
        description: {
          color: "var(--c-text-muted)",
        },
      },
    },
  },
});
