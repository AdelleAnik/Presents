import React from 'react';
import './Card.css';
import { Tooltip } from '@mui/material';
import EditIcon from '@mui/icons-material/EditOutlined';
import DeleteIcon from '@mui/icons-material/DeleteOutline';
import GiftImage from './GiftImage';

function Card({ item, onEdit, onDelete, cardRef, highlight }) {
  const url = item.url?.trim();
  const linked = /^https?:\/\//i.test(url);
  const Wrapper = linked ? 'a' : 'div';
  const element = React.useRef(null);
  React.useEffect(() => {
    if (highlight) element.current?.scrollIntoView?.({ behavior: 'smooth', block: 'center' });
  }, [highlight]);
  return (
    <div className={`card ${highlight ? 'highlighted' : ''}`}
      ref={cardRef || element}>
      <Wrapper className="card-link" {...(linked ? { href: url, target: '_blank', rel: 'noreferrer' } : {})}>
        <GiftImage src={item.image_url} />
        <div className="card-content">
          <small>{item.category}</small>
          <strong>{item.name}</strong>
          <span>{item.description}</span>
          {item.price?.trim() && <b>CAD$ {item.price}</b>}
        </div>
      </Wrapper>
      {onEdit && onDelete && <>
      <span className="visibility">{!item.is_public ? 'Private' : item.category_hidden ? 'Hidden' : 'Public'}</span>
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
