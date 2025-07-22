# Project Architecture & Component Overview

This document provides a comprehensive overview of the boilerplate architecture, reusable components, styling system, and iconography available in this repository. Use this as a reference to understand the structure and capabilities of the project.

---

## 1. **Component Library**

The project includes a robust set of pre-built, customizable UI components to accelerate development and ensure design consistency.

### **Icon**
- **Purpose:** Renders a registered icon. If `onPress` is provided, it wraps the icon in a `<TouchableOpacity />`; otherwise, it uses a `<View />`.
- **Props:**
  - `size`: Controls icon size.
  - `color`: Sets icon color.
  - `style`: Easily style the icon.
- **Available Icons:**
  - back, bell, caretLeft, caretRight, check, clap, community, components, debug, github, heart, hidden, ladybug, lock, menu, more, pin, podcast, settings, slack, view, x

### **TextField**
- **Purpose:** Allows entering and editing text.
- **Props:**
  - `status`: Affects both appearance and functionality (e.g., error, disabled).
  - Supports multiline input.
  - Flexible content passing and styling.

### **Toggle**
- **Purpose:** Boolean input (checkbox, radio, switch, etc.). Controlled component requiring `onValueChange` and `value` props.
- **Variants:**
  - Default: `checkbox`
  - Easily extensible for custom variants.
- **Statuses:**
  - Default, Error, Disabled
- **Styling:**
  - Style outer/inner wrappers and details.

### **Button**
- **Purpose:** Actionable button, wraps `Text` with a `Pressable`.
- **Presets:**
  - Default, Filled, Reversed
- **Content Passing:**
  - `text`, `tx`, children, `LeftAccessory`, `RightAccessory`, nested children, multiline
- **Styling:**
  - Container, text, accessories, pressed state
- **Disabling:**
  - Disabled state with custom styles for container, text, and accessories

### **ListItem**
- **Purpose:** List row with flexible content and accessory support.
- **Features:**
  - Adjustable height, separators, icons, custom left/right components
  - Integrates with FlatList & FlashList
  - Customizable styling

### **Card**
- **Purpose:** Card container for grouping content.
- **Presets:**
  - Multiple visual styles
- **Features:**
  - Vertical alignment, custom components, flexible content, styling

### **AutoImage**
- **Purpose:** Image component supporting remote and base64 URIs.
- **Features:**
  - Scales to fit dimensions

### **Text**
- **Purpose:** Typography component for consistent text rendering.
- **Presets:**
  - Multiple text styles (sizes, weights)
- **Features:**
  - Flexible content passing, easy styling

### **Header**
- **Purpose:** App/page header with actions and title.
- **Features:**
  - Action icons, action text, custom action components, title modes, styling

### **EmptyState**
- **Purpose:** Displayed when there is no data/content.
- **Presets:**
  - Multiple visual styles
- **Features:**
  - Flexible content passing, easy styling

---

## 2. **Styling System**
- **Theme:** Centralized theme files for colors, spacing, typography, and timing.
- **Customization:** All components accept `style` props for easy overrides.
- **Dark Mode:** Support for light and dark themes.

---

## 3. **Icon System**
- **Registration:** Icons are pre-registered and can be referenced by name.
- **Customization:** Size and color are easily adjustable via props.

---

## 4. **Component Extensibility**
- All components are designed for easy extension and customization.
- Variants and presets allow for rapid UI changes without rewriting components.

---

## 5. **Integration Examples**
- **ListItem** integrates seamlessly with FlatList and FlashList for performant lists.
- **Button** and **Toggle** support accessories and custom content for advanced use cases.

---

## 6. **Best Practices**
- Use provided presets and variants for consistency.
- Leverage the centralized theme for styling.
- Pass content via props or children as needed for flexibility.
- Use the icon system for all iconography to ensure consistency and scalability.

---

## 7. **Getting Started**
- Explore the `/app/components/` directory for source code and usage examples.
- Refer to the `/app/screens/DemoShowroomScreen/` for live demos of each component and their props.
- Use this document as a quick reference for available features and how to use them.

---

**This architecture and component overview is designed to help you quickly understand and utilize the built-in features of this boilerplate. For more details, refer to the source code and demo screens.** 