import React, { useEffect, useMemo, useState } from 'react'
import type { TableProps } from 'antd';
import { Form, Table, Popconfirm, Input, InputNumber } from 'antd';
import './App.css'

type OnChange = NonNullable<TableProps<BookDetails>['onChange']>;
type Filters = Parameters<OnChange>[1];

interface BookDetails {
  id: string;
  title: string;
  author: string;
  genre: string;
  totalPages: number;
  currentPage: number;
  notes: string | null;
}

interface ProgressProps {
  currentPosition: number;
  data: BookDetails;
}

interface EditableCellProps extends React.HTMLAttributes<HTMLElement> {
  editing: boolean;
  dataIndex: string;
  title: any;
  inputType: 'number' | 'text';
  data: BookDetails;
  index: number;
}

const EditableCell: React.FC<React.PropsWithChildren<EditableCellProps>> = ({
  editing,
  dataIndex,
  title,
  inputType,
  data,
  index,
  children,
  ...restProps
}) => {
  const inputNode = inputType === 'number' ? <InputNumber /> : <Input />;

  return (
    <td {...restProps}>
      {editing ? (
        <Form.Item
          name={dataIndex}
          style={{ margin: 0 }}
          rules={[
            {
              required: true,
              message: `Please Input ${title}!`,
            },
          ]}
        >
          {inputNode}
        </Form.Item>
      ) : (
        children
      )}
    </td>
  );

}

function App() {
  const [form] = Form.useForm();
  const [filteredInfo, setFilteredInfo] = useState<Filters>({})
  const [data, setData] = useState<BookDetails[]>([]);
  const [apiStatus, setApiStatus] = useState<string>('...');
  const [editingKey, setEditingKey] = useState('');
  const [searchText, setSearchText] = useState('');

  const isEditing = (data: BookDetails) => data.id === editingKey

  const edit = (data: Partial<BookDetails> & { id: React.Key }) => {
    form.setFieldsValue({ notes: "", ...data });
    setEditingKey(data.id)
  }

  const onChange: OnChange = (_pagination, filters) => {
    setFilteredInfo(filters);
  }

  const clearFilters = () => {
    setFilteredInfo({});
  }

  const save = async (id: React.Key) => {
    try {
      const row = (await form.validateFields()) as BookDetails;
      const existing = data.find((item) => item.id === id);
      const updated = { ...existing, ...row };

      const res = await fetch(`/api/collection/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updated),
      });
      if (!res.ok) throw new Error('Failed to save');

      setData((prev) =>
        prev.map((item) => (item.id === id ? updated : item))
      );
      setEditingKey('');
    } catch (err) {
      console.error(err);
    }
  };

  const cancel = () => setEditingKey('');

  const deleteBook = async (id: React.Key) => {
  try {
      const res = await fetch(`/api/collection/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Failed to delete');
      setData((prev) => prev.filter((item) => item.id !== id));
    } catch (err) {
      console.error(err);
    }
  };

  const allGenres = useMemo(() => {
    if (data && data.length) {
      return data.map((item, index) => ({ key: index, text: item.genre, value: item.genre}));
    }
    return []
  }, [data])

  const columns = [
    {
      key: 'title',
      title: "Title",
      dataIndex: "title",
      editable: true,
    },
    {
      key: 'author',
      title: "Author",
      dataIndex: "author",
      editable: true,
    },
    {
      key: 'genre',
      title: "Genre",
      dataIndex: "genre",
      filters: allGenres,
      filteredValue: filteredInfo.genre || null,
      onFilter: (value, record) => record.genre.includes(value as string),
      render: (genre: string) => <div className='genre'>{genre}</div>,
      editable: true,
    },
    {
      key: 'totalPages',
      title: "Total Pages",
      dataIndex: "totalPages",
      editable: true,
    },
    {
      key: 'currentPage',
      title: "Current Page",
      dataIndex: "currentPage",
      editable: true,
      render: (currentPage: number, data: BookDetails) => <Progress currentPosition={currentPage} data={data} />
    },
    {
      key: 'notes',
      title: "Notes",
      dataIndex: "notes",
      editable: true,
    },
    {
      key: 'options',
      title: "Options",
      dataIndex: 'options',
      render: (_: any, data: BookDetails) => {
        const editable = isEditing(data);
        return editable ? (
          <div>
            <button onClick={() => save(data.id)}>
              Save
            </button>
            <Popconfirm title="Are you sure you want to cancel?" onConfirm={cancel}>
              <button>
                Cancel
              </button>
            </Popconfirm>
          </div>
        ) :
          (<div>
            <button disabled={editingKey !== ''} onClick={() => edit(data)}>
              Edit
            </button>
            <Popconfirm title="Are you sure you want to delete this book?" onConfirm={() => deleteBook(data.id)}>
              <button>
                Delete
              </button>
            </Popconfirm>
          </div>)
      }
    }
  ]

  const mergedColumns: TableProps<BookDetails>['columns'] = columns.map((col) => {
    if (!col.editable) {
      return col;
    } else {
      return {
        ...col,
        onCell: (data: BookDetails) => ({
          data,
          inputType: col.dataIndex === 'currentPage' || col.dataIndex === 'totalPages' ? 'number' : 'text',
          dataIndex: col.dataIndex,
          title: col.title,
          editing: isEditing(data),
        })
      }
    }
  })

  useEffect(() => {
    fetch('/api/collection')
      .then((res) => res.json())
      .then((data) => { console.log(data); setData(data)})
      .catch(() => setApiStatus('error'))
  }, [])

  const Progress = ({ currentPosition, data }: ProgressProps) => {
    const progressPercent = Math.floor((currentPosition / data.totalPages) * 100);
    return <div>{currentPosition} ({progressPercent}%)</div>
  }

  const filteredData = data.filter((item) => {
    const search = searchText.toLowerCase();
    return (
      item.title.toLowerCase().includes(search) ||
      item.author.toLowerCase().includes(search)
    )
  })


  return (
    <div className="app">
      <div style={{ marginTop: 10, marginBottom: 10 }}>Your Personal Book Collection</div>
      <div className='controls-container'>
        <Input
          placeholder='Search by title or author'
          value={searchText}
          onChange={(e) => setSearchText(e.target.value)}
          style={{ width: 300, marginBottom: 16 }}
        />
      </div>
      <div className='table-container'>
        <Form form={form} component={false} validateTrigger="onChange">
          <Table
            dataSource={filteredData}
            components={{
              body: {
                cell: EditableCell
              }
            }}
            columns={mergedColumns}
            rowClassName={"editable-row"}
            pagination={{ onChange: cancel }}
            onChange={onChange}
          />
        </Form>
      </div>
    </div >
  )
}

export default App
