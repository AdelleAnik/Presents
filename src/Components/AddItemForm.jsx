import { useAuth } from '@clerk/clerk-react';
import PhotoField from './PhotoField';
import { uploadPhoto, removePhoto } from '../utils/photos';
import ProductLink from './ProductLink';
import React, { useEffect, useLayoutEffect, useState } from 'react';
import Modal from '@mui/material/Modal';
import { gql, useApolloClient, useMutation } from '@apollo/client';
import { Grid, TextField, Typography, Button, FormControl, Autocomplete, Dialog, DialogContent, DialogActions, DialogTitle, Grow, Snackbar } from '@mui/material';
import CheckCircleRounded from '@mui/icons-material/CheckCircleRounded';
import CancelRounded from '@mui/icons-material/CancelRounded';
import BackspaceOutlined from '@mui/icons-material/BackspaceOutlined';
import DeleteIcon from '@mui/icons-material/Delete';
import { motion } from 'framer-motion';
import './AddItemForm.css';
import { addOwnedPresent } from '../utils/addOwnedPresent';


export const ADD_PRESENT = gql`
  mutation AddPresent($gift: presents_insert_input!) {
    insert_presents(objects: [$gift]) {
      affected_rows
    }
  }
`;

const DELETE_PRESENTS_BY_CATEGORY = gql`
  mutation DeletePresentsByCategory($category: String!) {
    delete_presents(where: { category: { _eq: $category } }) {
      affected_rows
    }
  }
`;

export const UPDATE_PRESENT = gql`
  mutation UpdatePresent($id: Int!, $changes: presents_set_input!) {
    update_presents_by_pk(pk_columns: { id: $id }, _set: $changes) {
      id
    }
  }
`;

const fieldStyles = {
  '& .MuiOutlinedInput-root': {
    borderRadius: '12px',
    backgroundColor: 'var(--field-background)',
    '&:not(.Mui-error) fieldset': {
      borderColor: 'var(--field-border)',
    },
    '&:not(.Mui-error):hover fieldset': {
      borderColor: 'var(--field-hover)',
    },
    '&.Mui-focused:not(.Mui-error) fieldset': {
      borderColor: 'var(--field-focus)',
      boxShadow: '0 0 0 2px rgba(126, 87, 194, 0.1)',
    },
  },
  '& .MuiInputLabel-root:not(.Mui-error)': {
    fontWeight: 'bold',
    color: 'var(--field-label)',
  },
};

const labels = {
  name: 'Name',
  price: 'Price (optional)',
  description: 'Description (optional)',
  url: 'Product link (optional)',
};

const productLink = /^https?:\/\/([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]([a-z0-9-]{0,61}[a-z0-9])?([/?#][^\s\\\x00-\x1f\x7f]*)?$/i;

function validateGift({ name, category, price, url }) {
  const errors = {};
  if (!/[^\s\u200b\x00-\x1f\x7f]/.test(name)) errors.name = 'Please add a name';
  if (!/[^\s\u200b\x00-\x1f\x7f]/.test(category)) errors.category = 'Please add a category';
  if (price.trim() && !/^\d+([.,]\d{1,2})?$/.test(price.trim())) {
    errors.price = 'Enter a price in CAD, for example 24.99';
  }
  if (url.trim() && !productLink.test(url.trim())) {
    errors.url = 'Enter a store link like https://example.com/product';
  }
  return errors;
}

function AddItemForm({ presents = [], categories, defaultCategory, onClose, onSuccess, setFlyCard, categoryRefs, initialData = null }) {
  const [modal, setModal] = useState(null);
  // The on-screen keyboard can shrink the visible area without changing dvh.
  useLayoutEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport || !modal) return;
    function fitViewport() {
      modal.style.setProperty('--visible-height', `${viewport.height}px`);
      modal.style.setProperty('--visible-top', `${viewport.offsetTop}px`);
    }
    fitViewport();
    viewport.addEventListener('resize', fitViewport);
    viewport.addEventListener('scroll', fitViewport);
    return () => {
      viewport.removeEventListener('resize', fitViewport);
      viewport.removeEventListener('scroll', fitViewport);
    };
  }, [modal]);

  const isEditMode = Boolean(initialData?.id);
  const [formData, setFormData] = useState({
    name: initialData?.name || '',
    category: initialData?.category || defaultCategory || '',
    price: initialData?.price || '',
    description: initialData?.description || '',
    image_url: initialData?.image_url || '',
    url: initialData?.url || '',
  });

  const [isPublic, setIsPublic] = useState(initialData?.is_public === true);
  const { getToken } = useAuth();
  const [photo, setPhoto] = useState(null);
  const [preparing, setPreparing] = useState(false);
  useEffect(() => () => {
    if (photo) URL.revokeObjectURL(photo.preview);
  }, [photo]);

  function changePhoto(src, file) {
    setPhoto(file ? { preview: src, file } : null);
    setFormData(current => ({ ...current, image_url: src }));
    setSaveError('');
  }

  const [saving, setSaving] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const errors = validateGift(formData);

  function validationProps(field, inputProps = {}) {
    const message = submitted && errors[field];
    const filled = formData[field].trim() && !errors[field];
    const status = message
      ? <CancelRounded color="error" fontSize="small" />
      : filled && <CheckCircleRounded color="success" fontSize="small" />;
    return {
      required: field === 'name' || field === 'category',
      error: Boolean(message),
      helperText: message || undefined,
      InputProps: {
        ...inputProps,
        endAdornment: status || inputProps.endAdornment
          ? <>{status}{inputProps.endAdornment}</>
          : null,
      },
    };
  }

  const client = useApolloClient();
  const [addPresent] = useMutation(ADD_PRESENT);
  const [updatePresent] = useMutation(UPDATE_PRESENT);
  const [deletePresents] = useMutation(DELETE_PRESENTS_BY_CATEGORY);


  const [snackbarOpen, setSnackbarOpen] = useState(false);
  const [openDeleteModal, setOpenDeleteModal] = useState(false);
  const [categoryToDelete, setCategoryToDelete] = useState('');
  const [saveError, setSaveError] = useState('');

  const sparkleBurst = (x, y) => {
    for (let i = 0; i < 15; i++) {
      const sparkle = document.createElement('div');
      sparkle.className = 'sparkle';
      sparkle.style.left = `${x}px`;
      sparkle.style.top = `${y}px`;

      const angle = Math.random() * 2 * Math.PI;
      const radius = 100;
      const offsetX = Math.cos(angle) * radius;
      const offsetY = Math.sin(angle) * radius;
      sparkle.style.setProperty('--x', `${offsetX}px`);
      sparkle.style.setProperty('--y', `${offsetY}px`);

      document.body.appendChild(sparkle);

      setTimeout(() => {
        sparkle.remove();
      }, 1000);
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(current => ({ ...current, [name]: value }));
  };

  const handleCategoryChange = async (event, newValue, reason) => {
    // 🔒 Block deletion if user is just clearing input
    if (reason === 'clear') {
      setFormData((prev) => ({ ...prev, category: '' }));
      return;
    }

    // ✅ Update input normally
    setFormData((prev) => ({ ...prev, category: newValue || '' }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (saving || preparing) return;
    setSubmitted(true);
    if (Object.keys(errors).length) {
      const first = Array.from(e.currentTarget.elements).find(input => errors[input.name]);
      first?.focus();
      return;
    }
    const fields = {
      ...formData,
      url: formData.url.trim(),
      price: formData.price.trim().replace(',', '.'),
      is_public: isPublic,
    };
    const button = e.currentTarget.querySelector('button[type="submit"]');
    setSaveError('');
    setSaving(true);
    if (photo) {
      try {
        fields.image_url = await uploadPhoto(getToken, photo.file);
      } catch {
        setSaving(false);
        setSaveError('Photo upload failed. Try again or remove the photo to save without it.');
        return;
      }
    }
    try {
      if (isEditMode) {
        const result = await updatePresent({
          variables: {
            id: initialData.id,
            changes: fields,
          },
        });
        if (!result.data?.update_presents_by_pk) throw new Error('Gift not updated');
      } else {
        const result = await addOwnedPresent(client, addPresent, fields);
        if (result.data?.insert_presents?.affected_rows !== 1) throw new Error('Gift not added');
      }
    } catch (error) {
      setSaving(false);
      if (photo) void removePhoto(getToken, fields.image_url);
      const issue = error.graphQLErrors?.[0];
      const code = issue?.extensions?.code;
      const field = issue?.extensions?.path?.match(/\.(owner_id|is_public|category|image_url|url|name|description|price)\b/)?.[1];
      const constraint = issue?.message?.match(/\bpresents_(pkey|owner_id_fkey|\w+_key)\b/)?.[0];
      const detail = [code, field, constraint].filter(Boolean).join(' / ');
      setSaveError(detail ? 'Hasura rejected the save: ' + detail :
        error.message === 'Expected one linked profile' ? 'Could not identify your linked profile.' :
        'Save not confirmed. Refresh your list before trying again.');
      return;
    }

    if (initialData?.image_url && initialData.image_url !== fields.image_url) {
      void removePhoto(getToken, initialData.image_url);
    }
    const rect = button?.getBoundingClientRect();
    onSuccess();
    onClose();
    if (!isEditMode && rect) {
      sparkleBurst(rect.left + rect.width / 2, rect.top + rect.height / 2);
      const target = categoryRefs.current[formData.category];
      if (target) setFlyCard({ from: rect, to: target.getBoundingClientRect(), category: formData.category });
    }
  };




  return (
    <Modal
      open
      hideBackdrop
      ref={setModal}
      className="gift-modal"
      onClick={event => {
        if (event.target === event.currentTarget && !saving && !openDeleteModal) onClose();
      }}
    >
      <motion.form
        role="dialog"
        aria-modal="true"
        aria-labelledby="gift-form-title"
        tabIndex={-1}
        noValidate
        onSubmit={handleSubmit}
        initial={{ scale: 1 }}
        animate={{ scale: 1 }}
        transition={{
          type: 'spring',
          stiffness: 300,
          damping: 12,
        }}
        whileHover={{ boxShadow: '0 0 25px rgba(124, 77, 255, 0.3)' }}
        style={{
          backgroundColor: 'var(--surface)',
          padding: '20px',
          borderRadius: '16px',
          width: '100%',
          maxWidth: '400px',
          boxShadow: '0 6px 20px rgba(0, 0, 0, 0.15)',
          boxSizing: 'border-box', maxHeight: '100%',
          overflowY: 'auto',
          overscrollBehaviorY: 'contain',
        }}
      >
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
        >
          <Typography
            id="gift-form-title"
            variant="h4"
            component="h2"
            textAlign="center"
            sx={{
              fontWeight: 'bold',
              background: 'var(--form-title)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
              textShadow: '0 1px 2px rgba(0,0,0,0.1)',
              mb: 3,
            }}
          >
            {/* ✨ Add New Item ✨ */}
            {isEditMode ? 'Edit Gift' : 'Add a Gift'}
          </Typography>
        </motion.div>


        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2, duration: 0.5 }}
        >
          {!isEditMode && (
            <ProductLink
              fieldStyles={fieldStyles}
              formData={formData}
              setFormData={setFormData}
              saving={saving}
              validation={validationProps('url')}
            />
          )}
          <Grid container spacing={1.5}>
            {Object.keys(formData).filter(key => isEditMode || key !== "url").map((field) => (
              <Grid item xs={12} sm={12} key={field}>
                {field === 'image_url' ? (
                  <PhotoField src={formData.image_url} change={changePhoto} fieldStyles={fieldStyles}
                    busy={preparing} setBusy={setPreparing} saving={saving} />
                ) : field === 'category' ? (
                  <FormControl fullWidth variant="outlined">
                    <Autocomplete
                      freeSolo
                      disableClearable={!formData.category.trim()}
                      clearIcon={<BackspaceOutlined fontSize="small" />}
                      sx={{
                        '& .MuiOutlinedInput-root > .MuiSvgIcon-root': {
                          position: 'absolute', right: 14, pointerEvents: 'none',
                        },
                        '& .MuiOutlinedInput-root .MuiAutocomplete-endAdornment': { right: 38 },
                        '& .MuiOutlinedInput-root.MuiAutocomplete-inputRoot': {
                          paddingRight: formData.category.trim() ? '68px' : '38px',
                        },
                      }}
                      options={categories}
                      value={formData.category}
                      onChange={handleCategoryChange}
                      renderOption={({ key, ...props }, option) => (
                        <li
                          key={key} {...props}
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            padding: '8px 16px',
                            margin: '4px 8px',
                            borderRadius: '8px',
                            cursor: 'pointer',
                            backgroundColor: props['aria-selected'] ? 'var(--field-selected)' : 'transparent',
                            transition: 'background-color 0.2s ease',
                          }}
                          onMouseEnter={(e) => {
                            e.currentTarget.style.backgroundColor = 'var(--option-hover)';
                          }}
                          onMouseLeave={(e) => {
                            e.currentTarget.style.backgroundColor = props['aria-selected'] ? 'var(--field-selected)' : 'transparent';
                          }}
                        >
                          <span>{option}</span>
                          <DeleteIcon
                            fontSize="small"
                            style={{ cursor: 'pointer', marginLeft: 8 }}
                            onClick={(e) => {
                              e.stopPropagation();
                              setCategoryToDelete(option);
                              setOpenDeleteModal(true);
                            }}
                          />
                        </li>
                      )}

                      ListboxProps={{
                        style: {
                          backgroundColor: 'var(--field-background)',
                          borderRadius: '12px',
                          boxShadow: '0 4px 12px rgba(0, 0, 0, 0.08)',
                          padding: '6px 0',
                          fontSize: '0.95rem',
                          color: 'var(--option-text)',
                        }
                      }}
                      renderInput={(params) => (
                        <TextField
                          {...params}
                          label="Category"
                          variant="outlined"
                          name="category"
                          onChange={handleChange}
                          {...validationProps('category', params.InputProps)}
                          sx={fieldStyles}
                        />
                      )}

                    />
                    {!(submitted && errors.category) && <Typography
                      variant="caption"
                      sx={{
                        mt: 1,
                        fontSize: '0.8rem',
                        color: 'var(--field-label)',
                        fontStyle: 'italic',
                        textAlign: 'left',
                      }}
                    >
                      💡 Type to create a new category or select from the list.
                    </Typography>}
                  </FormControl>
                ) : (
                  <TextField
                    fullWidth
                    {...validationProps(field)}
                    label={labels[field]}
                    name={field}
                    value={formData[field]}
                    onChange={handleChange}
                    variant="outlined"
                    sx={fieldStyles}
                  />

                )}
              </Grid>
            ))}
          </Grid>
          <label className="gift-visibility">
            <input type="checkbox" role="switch" checked={isPublic}
              onChange={e => setIsPublic(e.target.checked)} />
            <span aria-hidden="true" />
            Show on my public profile
          </label>
        </motion.div>
        {saveError && <Typography role="alert" color="error">{saveError}</Typography>}
        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '20px' }}>
          <Button
            type="button"
            disabled={saving} onClick={onClose}
            variant="outlined"
            sx={{
              borderRadius: '999px',
              padding: '8px 24px',
              fontWeight: 'bold',
              color: 'var(--field-hover)',
              borderColor: 'var(--field-hover)',
              backgroundColor: 'transparent',
              transition: 'all 0.3s ease',
              '&:hover': {
                backgroundColor: 'var(--field-selected)',
                borderColor: 'var(--field-label)',
                color: 'var(--field-label)',
                boxShadow: '0 0 8px rgba(156, 39, 176, 0.2)',
              }
            }}
          >
            Cancel
          </Button>


          <Button
            type="submit"
            disabled={saving || preparing}
            variant="contained"
            sx={{
              backgroundColor: 'var(--accent)',
              borderRadius: '999px',
              padding: '8px 24px',
              fontWeight: 'bold',
              color: 'var(--on-accent)',
              boxShadow: '0 4px 10px rgba(240, 98, 146, 0.4)',
              '&:hover': {
                backgroundColor: 'var(--accent-hover)',
                boxShadow: '0 6px 14px rgba(240, 98, 146, 0.5)',
              }
            }}
          >
            {saving ? 'Saving...' : isEditMode ? 'Update' : 'Add'}
          </Button>
        </div>

        <Dialog
          open={openDeleteModal}
          onClose={() => setOpenDeleteModal(false)}
          TransitionComponent={Grow}
          BackdropProps={{
            style: {
              backdropFilter: 'blur(5px)',
              backgroundColor: 'rgba(0, 0, 0, 0.3)',
            },
          }}
          PaperProps={{
            sx: {
              borderRadius: 4,
              p: 3,
              boxShadow: 6,
              background: 'var(--surface)',
            },
          }}
        >
          <DialogTitle sx={{ fontWeight: 'bold', color: 'error.main' }}>
            ⚠️ Confirm Deletion
          </DialogTitle>

          <DialogContent>
            <Typography>
              Are you sure you want to delete all items under the category "<strong>{categoryToDelete}</strong>"?
            </Typography>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setOpenDeleteModal(false)} variant="outlined">
              Cancel
            </Button>
            <Button
              variant="contained"
              color="error"
              onClick={async () => {
                try {
                  await deletePresents({
                    variables: { category: categoryToDelete },

                  });
                  for (const gift of presents) {
                    if (gift.category === categoryToDelete) void removePhoto(getToken, gift.image_url);
                  }
                  if (formData.category === categoryToDelete) {
                    setFormData((prev) => ({ ...prev, category: '' }));
                  }
                  setOpenDeleteModal(false);
                  setSnackbarOpen(true);
                  onSuccess();
                } catch (err) {
                  console.error('Error deleting category:', err);
                  alert('Something went wrong while deleting.');
                }
              }}
            >
              Delete
            </Button>
          </DialogActions>
        </Dialog>
        <Snackbar
          open={snackbarOpen}
          autoHideDuration={3000}
          onClose={() => setSnackbarOpen(false)}
          message={`Category deleted.`}
          anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
        />

      </motion.form>
    </Modal>
  );
}

export default AddItemForm;
