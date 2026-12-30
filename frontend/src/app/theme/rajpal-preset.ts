import { definePreset } from '@primeuix/themes';
import Lara from '@primeuix/themes/lara';

/**
 * PrimeNG theme for the app: the Lara preset with the app's purple (#5d01a0)
 * as the primary colour instead of Lara's default green. Used by every
 * PrimeNG component: date range / selected day, selected dropdown option,
 * checkboxes, radio buttons, active tab, focus outlines, buttons.
 */
export const RajpalPreset = definePreset(Lara, {
  semantic: {
    primary: {
      50: '#f4ecfa',
      100: '#e6d4f3',
      200: '#cfaae8',
      300: '#b17bd9',
      400: '#8b44c5',
      500: '#5d01a0', // brand purple — main colour
      600: '#52018d',
      700: '#460178',
      800: '#3a0163',
      900: '#2e014f',
      950: '#1c0030',
    },
  },
});
