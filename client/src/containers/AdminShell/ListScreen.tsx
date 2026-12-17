import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import type { PagedList } from '../../contract/types';
import { callApi, getApiUrl } from '../../lib/api/api';
import { _t, inject } from '../../lib/i18n';
import { useApiRoot } from './ApiRootContext';
import { ListTable, type ListColumn } from './ListTable';
import './ListScreen.css';

const PAGE_SIZE = 20;

export type ListScreenProps = {
    /** The router path of the section, without slashes */
    section: string;
    resource: string;
};

type ListViewProps = ListScreenProps & {
    listUrl: string;
    columns: ListColumn[];
};

const ListView = ({ section, resource, listUrl, columns }: ListViewProps) => {
    const [offset, setOffset] = useState(0);
    const [text, setText] = useState('');
    const [search, setSearch] = useState('');
    const { data, error } = useQuery({
        queryKey: ['list', listUrl, offset, search],
        queryFn: async () => {
            const params = new URLSearchParams({
                limit: String(PAGE_SIZE),
                offset: String(offset),
            });
            if (search !== '') {
                params.set('q', search);
            }
            const body = await callApi<PagedList>(
                'GET',
                `${listUrl}?${params.toString()}`,
            );
            if (body === null) {
                throw new Error(`The API sent no body for ${listUrl}`);
            }
            return body;
        },
        retry: false,
        placeholderData: (previous) => previous,
    });

    const submitSearch = (event: FormEvent) => {
        event.preventDefault();
        setOffset(0);
        setSearch(text);
    };

    if (error) {
        return <p role="alert">{error.message}</p>;
    }
    if (!data) {
        return <p>{_t('Admin.LOADING', 'Loading...')}</p>;
    }
    const resourcePath = `/${section}/${resource}`;
    return (
        <div className="list-screen">
            <div className="list-screen__toolbar">
                <form className="list-screen__search" onSubmit={submitSearch}>
                    <input
                        type="search"
                        aria-label={_t('Admin.SEARCH', 'Search')}
                        value={text}
                        onChange={(event) => setText(event.target.value)}
                    />
                    <button type="submit">
                        {_t('Admin.SEARCH', 'Search')}
                    </button>
                </form>
                {data.can?.create && (
                    <Link
                        className="list-screen__add"
                        to={`${resourcePath}/new`}
                    >
                        {_t('Admin.LIST_ADD', 'Add')}
                    </Link>
                )}
            </div>
            <ListTable
                columns={columns}
                items={data.items}
                editPath={resourcePath}
            />
            <div className="list-screen__paging">
                <button
                    type="button"
                    disabled={offset === 0}
                    onClick={() => setOffset(Math.max(0, offset - PAGE_SIZE))}
                >
                    {_t('Admin.LIST_PREVIOUS', 'Previous')}
                </button>
                <button
                    type="button"
                    disabled={offset + PAGE_SIZE >= data.total}
                    onClick={() => setOffset(offset + PAGE_SIZE)}
                >
                    {_t('Admin.LIST_NEXT', 'Next')}
                </button>
                <p className="list-screen__total">
                    {inject(_t('Admin.LIST_TOTAL', '{total} records'), {
                        total: String(data.total),
                    })}
                </p>
            </div>
        </div>
    );
};

export const ListScreen = ({ section, resource }: ListScreenProps) => {
    const root = useApiRoot();
    // A menu resource has only a name and a title: its module segment is the one that lists it
    const segment = Object.keys(root.modules).find(
        (key) => resource in root.modules[key].resources,
    );
    if (segment === undefined) {
        return (
            <p>
                {_t('Admin.SHELL_NOT_FOUND', 'This page could not be found.')}
            </p>
        );
    }
    const { columns } = root.modules[segment].resources[resource];
    return (
        <ListView
            // A new resource starts on its first page, with no search
            key={`${section}/${resource}`}
            section={section}
            resource={resource}
            listUrl={`${getApiUrl()}/${segment}/${resource}`}
            columns={columns}
        />
    );
};
