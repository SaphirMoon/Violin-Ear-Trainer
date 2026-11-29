import type { ComponentPropsWithoutRef, ElementType, ReactNode } from 'react'

type GlassVariant = 'panel' | 'card' | 'chrome'

type GlassProps<T extends ElementType> = {
  as?: T
  variant?: GlassVariant
  /** Liquid lens refraction. Expensive: reserve for navigation chrome. */
  liquid?: boolean
  className?: string
  children?: ReactNode
} & Omit<ComponentPropsWithoutRef<T>, 'as' | 'className' | 'children'>

/** Frosted glass surface: blur, translucency, lit rim and layered depth. */
export function Glass<T extends ElementType = 'div'>({
  as,
  variant = 'panel',
  liquid = false,
  className = '',
  children,
  ...rest
}: GlassProps<T>) {
  const Tag: ElementType = as ?? 'div'
  const classes = [
    'glass',
    variant === 'chrome' && 'glass--chrome',
    variant === 'card' && 'glass--card',
    liquid && 'glass--liquid',
    className,
  ]
    .filter(Boolean)
    .join(' ')
  return (
    <Tag className={classes} {...rest}>
      {children}
    </Tag>
  )
}
