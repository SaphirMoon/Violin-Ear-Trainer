import type { ComponentPropsWithoutRef, ElementType, ReactNode } from 'react'

type SurfaceVariant = 'panel' | 'card'

type SurfaceProps<T extends ElementType> = {
  as?: T
  variant?: SurfaceVariant
  className?: string
  children?: ReactNode
} & Omit<ComponentPropsWithoutRef<T>, 'as' | 'className' | 'children'>

/** Flat surface with a hairline border; panels group a section, cards hold one item. */
export function Surface<T extends ElementType = 'div'>({
  as,
  variant = 'panel',
  className = '',
  children,
  ...rest
}: SurfaceProps<T>) {
  const Tag: ElementType = as ?? 'div'
  const classes = ['surface', variant === 'card' && 'surface--card', className]
    .filter(Boolean)
    .join(' ')
  return (
    <Tag className={classes} {...rest}>
      {children}
    </Tag>
  )
}
