import type { MouseEvent, MouseEventHandler } from 'react';
import classNames from 'classnames';
import BackButton from '../Button/BackButton';
import FileStatusIcon from '../FileStatusIcon/FileStatusIcon';
import Link from '../Link/Link';

export type CrumbIcon = {
    nodeName?: 'FileStatusIcon' | 'a' | 'button' | 'span';
    className?: string;
    hasRestrictedAccess?: boolean;
    onClick?: MouseEventHandler<HTMLElement>;
    tabIndex?: number;
    title?: string;
    'aria-label'?: string;
};

export type Crumb = {
    text: string;
    href?: string;
    onClick?: (event: MouseEvent<HTMLAnchorElement>) => void;
    icon?: CrumbIcon;
    icons?: CrumbIcon[];
};

export type BreadcrumbProps = {
    crumbs?: Crumb[];
    multiline?: boolean;
};

const renderIcon = (icon: CrumbIcon, index: number) => {
    const { className, hasRestrictedAccess, nodeName, ...attrs } = icon;
    const fontIconClassName = classNames(className?.match(/font-icon-[^\s]+/g));
    let extraClassName = classNames(
        'breadcrumb__icon',
        className?.replace(/font-icon-[^\s]+\s?/g, ''),
    );
    const key = `breadcrumb-icon-${index}`;

    if (nodeName === 'FileStatusIcon') {
        return (
            <FileStatusIcon
                key={key}
                fileID={0}
                hasRestrictedAccess={hasRestrictedAccess}
                extraClassName={extraClassName}
            />
        );
    }

    let Tag = nodeName ?? 'span';
    if (attrs.onClick && !nodeName) {
        Tag = 'button';
        extraClassName = classNames(extraClassName, 'btn btn-secondary');
    }
    return (
        <Tag key={key} tabIndex={0} {...attrs} className={extraClassName}>
            {fontIconClassName && (
                <span className={fontIconClassName} aria-hidden="true" />
            )}
        </Tag>
    );
};

const Breadcrumb = ({ crumbs, multiline = false }: BreadcrumbProps) => {
    const lastCrumb = crumbs?.[crumbs.length - 1];
    const parentCrumb = crumbs && crumbs.length > 1 ? crumbs.at(-2) : undefined;

    return (
        <div
            className={classNames(
                'breadcrumb__container fill-height flexbox-area-grow',
                { 'breadcrumb__container--multiline': multiline },
            )}
        >
            {parentCrumb && (
                <BackButton
                    className="breadcrumb__back"
                    href={parentCrumb.href}
                    onClick={parentCrumb.onClick}
                />
            )}
            {crumbs && crumbs.length > 1 && (
                <div className="breadcrumb__list-container">
                    <ol className="breadcrumb">
                        {crumbs.slice(0, -1).map((crumb) => (
                            <li key={crumb.text} className="breadcrumb__item">
                                <Link
                                    className="breadcrumb__item-title"
                                    href={crumb.href ?? ''}
                                    onClick={crumb.onClick}
                                >
                                    {crumb.text}
                                </Link>
                            </li>
                        ))}
                    </ol>
                </div>
            )}
            {lastCrumb && (
                <div className="breadcrumb__item breadcrumb__item--last">
                    <h2 className="breadcrumb__item-title">
                        {lastCrumb.text}
                        {lastCrumb.icon && renderIcon(lastCrumb.icon, 0)}
                        {lastCrumb.icons?.map(renderIcon)}
                    </h2>
                </div>
            )}
        </div>
    );
};

export { Breadcrumb as Component };

export default Breadcrumb;
