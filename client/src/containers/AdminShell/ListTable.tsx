import { Link } from 'react-router-dom';
import type { LightItem } from '../../contract/types';

export type ListColumn = { name: string; title: string };

export type ListTableProps = {
    columns: ListColumn[];
    items: LightItem[];
    editPath: string;
};

const toCellText = (value: unknown): string =>
    typeof value === 'string' ||
    typeof value === 'number' ||
    typeof value === 'boolean'
        ? String(value)
        : '';

export const ListTable = ({ columns, items, editPath }: ListTableProps) => (
    <table className="list-table">
        <thead>
            <tr>
                {columns.map(({ name, title }) => (
                    <th key={name} scope="col">
                        {title}
                    </th>
                ))}
            </tr>
        </thead>
        <tbody>
            {items.map((item) => (
                <tr key={item.ID}>
                    {columns.map(({ name }, index) => (
                        <td key={name}>
                            {index === 0 ? (
                                <Link to={`${editPath}/${item.ID}`}>
                                    {toCellText(item[name])}
                                </Link>
                            ) : (
                                toCellText(item[name])
                            )}
                        </td>
                    ))}
                </tr>
            ))}
        </tbody>
    </table>
);
