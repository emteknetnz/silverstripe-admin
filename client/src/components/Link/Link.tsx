import type { AnchorHTMLAttributes, ReactNode } from 'react';
import { useInRouterContext, Link as RouterLink } from 'react-router-dom';

/**
 * This component can be used whenever a component which needs a relative link
 * might be rendered in both context within a router (e.g. asset admin) and
 * contexts without a router (e.g. inside an image upload modal).
 */
export type LinkProps = Omit<
    AnchorHTMLAttributes<HTMLAnchorElement>,
    'href' | 'children'
> & {
    children: ReactNode;
    href: string;
};

const Link = ({ children, href, ...props }: LinkProps) => {
    const hasRouter = useInRouterContext();

    if (hasRouter) {
        return (
            <RouterLink {...props} to={href}>
                {children}
            </RouterLink>
        );
    }

    return (
        <a {...props} href={href}>
            {children}
        </a>
    );
};

export default Link;
