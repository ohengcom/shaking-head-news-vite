import { type ComponentProps } from 'react'
import { Link as RouterLink, useInRouterContext } from 'react-router-dom'

type LinkProps = ComponentProps<'a'> & {
  href: string
  replace?: boolean
}

function isExternalHref(href: string): boolean {
  return /^(https?:)?\/\//.test(href) || href.startsWith('mailto:') || href.startsWith('tel:')
}

export default function Link({ href, replace, children, ...props }: LinkProps) {
  const inRouter = useInRouterContext()

  if (isExternalHref(href) || !inRouter) {
    return (
      <a href={href} {...props}>
        {children}
      </a>
    )
  }

  return (
    <RouterLink to={href} replace={replace} {...props}>
      {children}
    </RouterLink>
  )
}
