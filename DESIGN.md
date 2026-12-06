# Fabae visual system

## World

“Cuộn phim đời thường” is a quiet everyday photo journal. The interface stays candid, warm, and clear so conversations and real photos carry the color. Keep the existing Fabae name and purple logo as a small brand mark. Use no decorative gradients, glows, or looping motion.

## Palette

| Role | Light | Dark |
| --- | --- | --- |
| App background | Ivory `#F4F3EE` | Charcoal `#1F211E` |
| Surface | Warm white `#FFFEFA` | Raised charcoal `#292B27` |
| Main text | Charcoal `#22231F` | Warm white `#F2F0E8` |
| Muted text | `#6B6B62` | `#B7B8AD` |
| Hairline | `#E7E5DC` | `#3B3D37` |
| Primary accent | Lemon `#F0CF4F` | Lemon `#F0CF4F` |
| Selected surface | Pale lemon `#FBF4CF` | Dark olive `#45412B` |

Use lemon for primary actions and active or unseen states. Put charcoal text on lemon. Reserve red, green, amber, and blue for destructive, success/online, warning, and informational meaning. Keep status text readable in both themes.

## Type

Use the platform system sans stack (`system-ui`, `-apple-system`, `BlinkMacSystemFont`, `Segoe UI`, `sans-serif`) for body and headings. Keep labels direct and compact; use weight and size for hierarchy rather than decorative typography.

## Story ring

Unseen Stories use a thin, static lemon ring. Viewed Stories use a thin neutral ring. The ring does not pulse, glow, or animate.

## Components

- Use a 4px spacing rhythm, a 12px panel/control radius, and thin hairline borders.
- Standard buttons and inputs are 40px high; compact buttons and sidebar menu controls are 32–36px. Keep icon controls square and touch targets comfortable.
- Cards and dialogs use warm/dark semantic surfaces, clear borders, and soft neutral separation only when needed.
- Hover states use the theme's neutral or selected surface. Focus stays visible with a 2px ring; errors and disabled states retain semantic meaning.
- Preserve component variants, props, validation, loading, empty, error, disabled, and confirmation behavior.

## Motion and themes

Honor the existing light/dark switch. Use short transitions for state changes only; do not add gradients, colored halos, backdrop blur as decoration, or repeating movement.
