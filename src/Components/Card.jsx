import React from 'react';
import './Card.css';
import { Tooltip } from '@mui/material';
import EditIcon from '@mui/icons-material/EditOutlined';
import DeleteIcon from '@mui/icons-material/DeleteOutline';
import GiftImage from './GiftImage';

function Card({ item, onEdit, onDelete, cardRef, highlight }) {
  const element = React.useRef(null);
  React.useEffect(() => {
    if (highlight) element.current?.scrollIntoView?.({ behavior: 'smooth', block: 'center' });
  }, [highlight]);
  return (
    <div className={`card ${highlight ? 'highlighted' : ''}`}
      ref={cardRef || element}>
      <a href={/^https?:\/\//i.test(item.url) ? item.url : undefined} target="_blank" rel="noreferrer" className="card-link">
        <GiftImage src={item.image_url} />
        <div className="card-content">
          <small>{item.category}</small>
          <strong>{item.name}</strong>
          <span>{item.description}</span>
          <b>CAD$ {item.price}</b>
        </div>
      </a>
      {onEdit && onDelete && <>
      <span className="visibility">{item.is_public ? 'Public' : 'Private'}</span>
      <div className="card-actions">
        <Tooltip title="Edit Gift">
          <button aria-label="Edit gift" onClick={() => onEdit(item)}><EditIcon fontSize="small" /></button>
        </Tooltip>
        <Tooltip title="Delete Gift">
          <button aria-label="Delete gift" onClick={() => onDelete(item)}><DeleteIcon fontSize="small" /></button>
        </Tooltip>
      </div>
      </>}
    </div>
  );
}

export default Card;
