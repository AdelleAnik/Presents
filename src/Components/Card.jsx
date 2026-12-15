import React from 'react';
import './Card.css';
import { Typography, Tooltip } from '@mui/material';

function Card({ item, onEdit, onDelete, cardRef, highlight }) {
  const element = React.useRef(null);
  React.useEffect(() => {
    if (highlight) element.current?.scrollIntoView?.({ behavior: 'smooth', block: 'center' });
  }, [highlight]);
  return (
    <div className={`card ${highlight ? 'highlighted' : ''}`}
      ref={cardRef || element}>
      <a href={/^https?:\/\//i.test(item.url) ? item.url : undefined} target="_blank" rel="noreferrer" className="card-link">
        {item.image_url && <img src={item.image_url} alt={item.name} />}
        <div className="card-content">
          <Typography>{item.name}</Typography>
          <Typography>CAD$ {item.price}</Typography>
          <Typography>{item.description}</Typography>
        </div>
      </a>
      {onEdit && onDelete && <>
      <span className="visibility">{item.is_public ? 'Public' : 'Private'}</span>
      <div className="card-actions">
        <Tooltip title="Edit Gift">
          <button aria-label="Edit gift" onClick={() => onEdit(item)}>✏️</button>
        </Tooltip>
        <Tooltip title="Delete Gift">
          <button aria-label="Delete gift" onClick={() => onDelete(item)}>🗑️</button>
        </Tooltip>
      </div>
      </>}
    </div>
  );
}

export default Card;
