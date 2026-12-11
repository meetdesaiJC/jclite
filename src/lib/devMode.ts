/**
 * Labels a design-system component's root element for Dev Mode.
 *
 * Dev Mode tells a dev which library component they clicked and with which
 * settings — the same "Component" section Figma's Dev Mode shows. Component
 * names don't survive a production build (the bundler renames functions), so
 * each component says who it is in two data attributes instead. They render
 * nothing and change no styling.
 *
 *   <button {...dsAttrs("Button", { variant, size })} {...props}>
 */
export function dsAttrs(
  name: string,
  props?: Record<string, string | number | boolean | null | undefined>
): { "data-ds": string; "data-ds-props"?: string } {
  const pairs = Object.entries(props ?? {})
    .filter(([, value]) => value !== undefined && value !== null && value !== false)
    .map(([key, value]) => (value === true ? key : `${key}=${value}`));
  return pairs.length
    ? { "data-ds": name, "data-ds-props": pairs.join(" ") }
    : { "data-ds": name };
}
