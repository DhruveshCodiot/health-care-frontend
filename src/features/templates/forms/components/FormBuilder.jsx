import { useState } from 'react';
import { createPortal } from 'react-dom';
import { getIn, useFormikContext } from 'formik';
import clsx from 'clsx';
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  closestCenter,
  pointerWithin,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  ArrowDown,
  ArrowUp,
  Circle,
  Copy,
  GripVertical,
  Plus,
  Square,
  Trash2,
  TriangleAlert,
  X,
} from 'lucide-react';
import { Button, Card, Select } from '@/components/common';
import { FormInput, FormTextarea } from '@/components/form';
import { fileHint } from '@/constants/files';
import {
  FIELD_TYPES,
  FIELD_GROUPS,
  FIELD_TYPE_OPTIONS,
  FORM_LIMITS,
  RATING_OPTIONS,
  SCALE_MAX_OPTIONS,
  SCALE_MIN_OPTIONS,
  TEXT_TYPES,
  fieldTypeMeta,
  isChoiceType,
  isQuestion,
  isUploadType,
  uploadCountOptions,
  uploadFolder,
  uploadNoun,
} from '../formConstants';
import { changeFieldType, duplicateField, emptyField, emptyOption, moveItem } from '../formHelpers';
import styles from './Forms.module.css';

const T = FIELD_TYPES;
const TYPE_SELECT_OPTIONS = FIELD_TYPE_OPTIONS.map(({ value, label }) => ({ value, label }));

/**
 * Mouse drag (after a small move, so clicks still work), touch drag (press and hold, so the
 * page still scrolls) and keyboard drag (space, then the arrow keys).
 */
const useDragSensors = () =>
  useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

/** Drag listeners without the keyboard one, for elements that keep Enter / Space for a click. */
const pointerListeners = (listeners = {}) =>
  Object.fromEntries(Object.entries(listeners).filter(([name]) => name !== 'onKeyDown'));

/** The question list as a drop target (also its gaps and the space under the last question). */
const CANVAS_ID = 'form-canvas';
const withoutCanvas = (args) => ({
  ...args,
  droppableContainers: args.droppableContainers.filter(({ id }) => id !== CANVAS_ID),
});

/**
 * Reordering snaps to the nearest question. A field dragged in from the palette only lands
 * while the pointer is over the list: on a question, or in a gap (then the nearest question).
 */
const detectCollision = (args) => {
  if (!args.active.data.current?.palette) return closestCenter(withoutCanvas(args));
  const under = pointerWithin(args);
  const question = under.find(({ id }) => id !== CANVAS_ID);
  if (question) return [question];
  return under.length ? closestCenter(withoutCanvas(args)) : [];
};

/** Reorders `items` (objects with an `id`) after a drag. */
const reorder = (items, { active, over }) => {
  if (!over || active.id === over.id) return null;
  const from = items.findIndex((item) => item.id === active.id);
  const to = items.findIndex((item) => item.id === over.id);
  return from === -1 || to === -1 ? null : moveItem(items, from, to);
};

const DragHandle = ({ sortable, label, className }) => (
  <button
    type="button"
    ref={sortable.setActivatorNodeRef}
    className={clsx(styles.handle, className)}
    aria-label={label}
    {...sortable.attributes}
    {...sortable.listeners}
  >
    <GripVertical size={16} aria-hidden="true" />
  </button>
);

const sortableStyle = ({ transform, transition }) => ({
  transform: CSS.Translate.toString(transform),
  transition,
});

/* ------------------------------------------------------------------ options */

const OptionRow = ({ path, index, type, removable, autoFocus, onRemove, onEnter }) => {
  const { values } = useFormikContext();
  const option = getIn(values, `${path}.${index}`);
  const sortable = useSortable({ id: option.id });
  const Marker = type === T.MULTI_CHOICE ? Square : Circle;

  return (
    <li
      ref={sortable.setNodeRef}
      style={sortableStyle(sortable)}
      className={clsx(styles.option, sortable.isDragging && styles.dragging)}
    >
      <DragHandle sortable={sortable} label={`Reorder option ${index + 1}`} />
      {type === T.DROPDOWN || type === T.MULTI_SELECT ? (
        <span className={styles.optionIndex} aria-hidden="true">
          {index + 1}.
        </span>
      ) : (
        <Marker size={16} className={styles.optionMarker} aria-hidden="true" />
      )}
      <FormInput
        name={`${path}.${index}.label`}
        label={`Option ${index + 1}`}
        hideLabel
        placeholder={`Option ${index + 1}`}
        maxLength={FORM_LIMITS.OPTION}
        autoFocus={autoFocus}
        containerClassName={styles.optionInput}
        onKeyDown={(event) => {
          if (event.key !== 'Enter') return;
          event.preventDefault();
          event.stopPropagation();
          onEnter();
        }}
      />
      <button
        type="button"
        className={styles.iconButton}
        onClick={onRemove}
        disabled={!removable}
        aria-label={`Remove option ${index + 1}`}
      >
        <X size={15} aria-hidden="true" />
      </button>
    </li>
  );
};

/** The options of a choice question: type to rename, drag to reorder, Enter adds the next. */
const OptionsEditor = ({ path, type }) => {
  const { values, errors, submitCount, setFieldValue } = useFormikContext();
  const options = getIn(values, path) ?? [];
  const listError = getIn(errors, path);
  const sensors = useDragSensors();
  const [addedId, setAddedId] = useState(null);
  const full = options.length >= FORM_LIMITS.OPTIONS;

  const add = () => {
    if (full) return;
    const option = emptyOption();
    setAddedId(option.id);
    setFieldValue(path, [...options, option]);
  };

  return (
    <div className={styles.options}>
      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragEnd={(event) => {
          const next = reorder(options, event);
          if (next) setFieldValue(path, next);
        }}
      >
        <SortableContext
          items={options.map((option) => option.id)}
          strategy={verticalListSortingStrategy}
        >
          <ul className={styles.optionList} aria-label="Options">
            {options.map((option, index) => (
              <OptionRow
                key={option.id}
                path={path}
                index={index}
                type={type}
                removable={options.length > 1}
                autoFocus={option.id === addedId}
                onRemove={() =>
                  setFieldValue(
                    path,
                    options.filter((item) => item.id !== option.id),
                  )
                }
                onEnter={add}
              />
            ))}
          </ul>
        </SortableContext>
      </DndContext>
      {submitCount > 0 && typeof listError === 'string' && (
        <p className={styles.listError} role="alert">
          {listError}
        </p>
      )}
      <div>
        <Button variant="ghost" size="sm" icon={Plus} onClick={add} disabled={full}>
          Add option
        </Button>
      </div>
    </div>
  );
};

/* ------------------------------------------------------------- one question */

/** What the answer control will look like, for types with nothing else to configure. */
const AnswerHint = ({ type }) => {
  const text = {
    [T.DATE]: 'Day, month, year',
    [T.TIME]: 'Hours and minutes',
    [T.DATETIME]: 'Day, month, year and the time',
    [T.COLOR]: 'A color from the picker, stored as a hex code such as #1d4ed8',
    [T.TOGGLE]:
      'A switch: Yes or No. When required, it has to be switched on - use it for a confirmation.',
  }[type];
  return text ? <p className={styles.answerHint}>{text}</p> : null;
};

const FieldEditor = ({ index, total, field, sortable, actions }) => {
  const path = `fields.${index}`;
  const number = index + 1;
  const question = isQuestion(field.type);
  const { isSubmitting } = useFormikContext();

  return (
    <div role="group" aria-label={`Question ${number}`} className={styles.editor}>
      <DragHandle
        sortable={sortable}
        label={`Reorder question ${number}`}
        className={styles.handleTop}
      />

      <div className={styles.editorTop}>
        <FormInput
          name={`${path}.label`}
          label={question ? 'Question' : 'Section title'}
          placeholder={question ? 'Untitled question' : 'Untitled section'}
          maxLength={FORM_LIMITS.LABEL}
          autoFocus
        />
        <Select
          label="Answer type"
          value={field.type}
          options={TYPE_SELECT_OPTIONS}
          onChange={(event) => actions.change(changeFieldType(field, event.target.value))}
          disabled={isSubmitting}
        />
      </div>

      <FormInput
        name={`${path}.help`}
        label={question ? 'Help text' : 'Description'}
        placeholder="Optional — shown under the question"
        maxLength={FORM_LIMITS.HELP}
      />

      {isChoiceType(field.type) && <OptionsEditor path={`${path}.options`} type={field.type} />}

      {field.type === T.SCALE && (
        <div className={styles.settings}>
          <Select
            label="From"
            value={field.scaleMin}
            options={SCALE_MIN_OPTIONS}
            onChange={(event) => actions.change({ ...field, scaleMin: event.target.value })}
          />
          <Select
            label="To"
            value={field.scaleMax}
            options={SCALE_MAX_OPTIONS}
            onChange={(event) => actions.change({ ...field, scaleMax: event.target.value })}
          />
          <FormInput name={`${path}.minLabel`} label="Low end label" placeholder="e.g. No pain" />
          <FormInput
            name={`${path}.maxLabel`}
            label="High end label"
            placeholder="e.g. Worst pain"
          />
        </div>
      )}

      {TEXT_TYPES.includes(field.type) && (
        <div className={styles.settings}>
          <FormInput
            name={`${path}.placeholder`}
            label="Placeholder"
            placeholder="Optional — example shown in the empty field"
            containerClassName={field.type === T.NUMBER ? undefined : styles.wide}
          />
          {field.type === T.NUMBER && (
            <div className={styles.range}>
              <FormInput name={`${path}.min`} label="Minimum" inputMode="decimal" />
              <FormInput name={`${path}.max`} label="Maximum" inputMode="decimal" />
            </div>
          )}
        </div>
      )}

      {field.type === T.RANGE && (
        <div className={styles.settings3}>
          <FormInput name={`${path}.rangeMin`} label="Minimum value" inputMode="decimal" />
          <FormInput name={`${path}.rangeMax`} label="Maximum value" inputMode="decimal" />
          <FormInput
            name={`${path}.rangeStep`}
            label="Step"
            inputMode="decimal"
            helperText="How far one notch of the slider moves."
          />
        </div>
      )}

      {field.type === T.RATING && (
        <div className={styles.settings}>
          <Select
            label="Number of stars"
            value={field.ratingMax}
            options={RATING_OPTIONS}
            onChange={(event) => actions.change({ ...field, ratingMax: event.target.value })}
          />
        </div>
      )}

      {isUploadType(field.type) && (
        <div className={styles.settings}>
          <Select
            label={field.type === T.FILE ? 'Files allowed' : 'Images allowed'}
            value={field.maxFiles}
            options={uploadCountOptions(field.type)}
            onChange={(event) => actions.change({ ...field, maxFiles: event.target.value })}
            helperText={`${fileHint(uploadFolder(field.type))} each.`}
          />
        </div>
      )}

      <AnswerHint type={field.type} />

      <div className={styles.editorFoot}>
        <div className={styles.tools}>
          <button
            type="button"
            className={styles.iconButton}
            onClick={() => actions.move(index - 1)}
            disabled={index === 0}
            aria-label={`Move question ${number} up`}
          >
            <ArrowUp size={16} aria-hidden="true" />
          </button>
          <button
            type="button"
            className={styles.iconButton}
            onClick={() => actions.move(index + 1)}
            disabled={index === total - 1}
            aria-label={`Move question ${number} down`}
          >
            <ArrowDown size={16} aria-hidden="true" />
          </button>
          <button
            type="button"
            className={styles.iconButton}
            onClick={actions.duplicate}
            disabled={total >= FORM_LIMITS.FIELDS}
            aria-label={`Duplicate question ${number}`}
          >
            <Copy size={16} aria-hidden="true" />
          </button>
          <button
            type="button"
            className={clsx(styles.iconButton, styles.iconDanger)}
            onClick={actions.remove}
            disabled={total === 1}
            aria-label={`Delete question ${number}`}
          >
            <Trash2 size={16} aria-hidden="true" />
          </button>
        </div>
        {question && (
          <label className={styles.switch}>
            <input
              type="checkbox"
              role="switch"
              checked={field.required}
              onChange={(event) => actions.change({ ...field, required: event.target.checked })}
              disabled={isSubmitting}
            />
            <span className={styles.switchTrack} aria-hidden="true" />
            Required
          </label>
        )}
      </div>
    </div>
  );
};

/** A question that is not being edited: its number, text and type. Click to edit. */
const FieldSummary = ({ index, field, sortable, invalid, onOpen }) => {
  const meta = fieldTypeMeta(field.type);
  const Icon = meta.icon;
  const question = isQuestion(field.type);
  return (
    // The whole row drags (mouse / touch); the grip also takes the keyboard.
    <div
      className={clsx(styles.summary, !question && styles.summarySection)}
      {...pointerListeners(sortable.listeners)}
    >
      <DragHandle sortable={sortable} label={`Reorder question ${index + 1}`} />
      <button type="button" className={styles.summaryOpen} onClick={onOpen}>
        <span className={styles.summaryIndex} aria-hidden="true">
          {index + 1}
        </span>
        <span className={styles.summaryText}>
          <strong>
            {field.label.trim() || (question ? 'Untitled question' : 'Untitled section')}
            {field.required && (
              <span className={styles.asterisk} title="Required">
                {' '}
                *
              </span>
            )}
          </strong>
          <span>
            <Icon size={13} aria-hidden="true" /> {meta.label}
            {isChoiceType(field.type) && ` · ${field.options.length} options`}
            {field.type === T.SCALE && ` · ${field.scaleMin}–${field.scaleMax}`}
            {field.type === T.RANGE && ` · ${field.rangeMin}–${field.rangeMax}`}
            {field.type === T.RATING && ` · ${field.ratingMax} stars`}
            {isUploadType(field.type) &&
              ` · ${
                field.maxFiles === '1'
                  ? `1 ${uploadNoun(field.type)}`
                  : `up to ${field.maxFiles} ${uploadNoun(field.type, 2)}`
              }`}
          </span>
        </span>
        {invalid && (
          <span className={styles.summaryWarn}>
            <TriangleAlert size={14} aria-hidden="true" /> Needs attention
          </span>
        )}
      </button>
    </div>
  );
};

const SortableField = ({ field, index, total, active, invalid, dropMark, onOpen, actions }) => {
  const sortable = useSortable({ id: field.id });
  return (
    <li
      ref={sortable.setNodeRef}
      style={sortableStyle(sortable)}
      className={clsx(
        styles.field,
        active && styles.fieldActive,
        invalid && !active && styles.fieldInvalid,
        sortable.isDragging && styles.dragging,
        dropMark === 'before' && styles.dropBefore,
        dropMark === 'after' && styles.dropAfter,
      )}
    >
      {active ? (
        <FieldEditor
          index={index}
          total={total}
          field={field}
          sortable={sortable}
          actions={actions}
        />
      ) : (
        <FieldSummary
          index={index}
          field={field}
          sortable={sortable}
          invalid={invalid}
          onOpen={onOpen}
        />
      )}
    </li>
  );
};

/* ------------------------------------------------------------------ palette */

/** A field type in the palette: click to add it, or drag it to a place in the form. */
const PaletteItem = ({ type, label, icon: Icon, disabled, onAdd }) => {
  const { setNodeRef, listeners, isDragging } = useDraggable({
    id: `palette:${type}`,
    data: { palette: type },
    disabled,
  });
  return (
    <li>
      <button
        type="button"
        ref={setNodeRef}
        className={clsx(isDragging && styles.paletteDragging)}
        onClick={() => onAdd(type)}
        disabled={disabled}
        {...pointerListeners(listeners)}
      >
        <Icon size={16} aria-hidden="true" />
        <span>{label}</span>
      </button>
    </li>
  );
};

/** What follows the pointer while a palette field is dragged. */
const PaletteChip = ({ type }) => {
  const { label, icon: Icon } = fieldTypeMeta(type);
  return (
    <div className={styles.paletteChip}>
      <Icon size={16} aria-hidden="true" />
      <span>{label}</span>
    </div>
  );
};

const DropCanvas = ({ dropping, children }) => {
  const { setNodeRef } = useDroppable({ id: CANVAS_ID });
  return (
    <div ref={setNodeRef} className={clsx(styles.canvas, dropping && styles.canvasDropping)}>
      {children}
    </div>
  );
};

/* ------------------------------------------------------------------ builder */

/**
 * The form builder (inside the page's <Formik>): the form's title, then its questions as a
 * list that can be dragged into order. One question is open for editing at a time. A field
 * type from the palette is dragged to its place in the list, or clicked to add it right after
 * the open question.
 *
 * @param {{ activeId: string | null, onActivate: (id: string | null) => void }} props
 */
const FormBuilder = ({ activeId, onActivate }) => {
  const { values, errors, submitCount, setFieldValue } = useFormikContext();
  const { fields } = values;
  const sensors = useDragSensors();
  const full = fields.length >= FORM_LIMITS.FIELDS;
  const questions = fields.filter((field) => isQuestion(field.type));
  const setFields = (next) => setFieldValue('fields', next);
  // A palette drag in progress: the field type, and the position it would land on.
  const [paletteType, setPaletteType] = useState(null);
  const [dropAt, setDropAt] = useState(null);

  const insertAt = (type, at) => {
    if (full) return;
    const field = emptyField(type);
    const next = [...fields];
    next.splice(at, 0, field);
    setFields(next);
    onActivate(field.id);
  };

  const add = (type) => {
    const at = fields.findIndex((item) => item.id === activeId);
    insertAt(type, at === -1 ? fields.length : at + 1);
  };

  /** Above the question under the pointer, or below it once past its middle. */
  const dropIndex = ({ active, over }) => {
    const index = over ? fields.findIndex((item) => item.id === over.id) : -1;
    if (index === -1) return null;
    const dragged = active.rect.current.translated;
    if (!dragged) return index;
    const below = dragged.top + dragged.height / 2 > over.rect.top + over.rect.height / 2;
    return below ? index + 1 : index;
  };
  const trackDrop = (event) => {
    if (event.active.data.current?.palette) setDropAt(dropIndex(event));
  };
  const endDrag = () => {
    setPaletteType(null);
    setDropAt(null);
  };
  const dropMark = (index) => {
    if (dropAt === index) return 'before';
    return dropAt === fields.length && index === fields.length - 1 ? 'after' : null;
  };

  const actionsFor = (field, index) => ({
    change: (next) => setFields(fields.map((item) => (item.id === field.id ? next : item))),
    move: (to) => setFields(moveItem(fields, index, to)),
    duplicate: () => {
      const copy = duplicateField(field);
      const next = [...fields];
      next.splice(index + 1, 0, copy);
      setFields(next);
      onActivate(copy.id);
    },
    remove: () => {
      const next = fields.filter((item) => item.id !== field.id);
      setFields(next);
      onActivate(next[Math.min(index, next.length - 1)]?.id ?? null);
    },
  });

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={detectCollision}
      onDragStart={({ active }) => setPaletteType(active.data.current?.palette ?? null)}
      onDragMove={trackDrop}
      onDragOver={trackDrop}
      onDragCancel={endDrag}
      onDragEnd={(event) => {
        const type = event.active.data.current?.palette;
        endDrag();
        if (type) {
          const at = dropIndex(event);
          if (at !== null) insertAt(type, at);
          return;
        }
        const next = reorder(fields, event);
        if (next) setFields(next);
      }}
    >
      <div className={styles.columns}>
        <div className={styles.main}>
          <Card framed className={styles.titleCard}>
            <div className={styles.titleFields}>
              <FormInput
                name="title"
                label="Form title"
                placeholder="e.g. New patient intake"
                maxLength={FORM_LIMITS.TITLE}
                required
              />
              <FormTextarea
                name="description"
                label="Description"
                placeholder="Optional — shown under the title when the form is filled in"
                rows={2}
                maxLength={FORM_LIMITS.DESCRIPTION}
              />
            </div>
          </Card>

          <DropCanvas dropping={Boolean(paletteType)}>
            <SortableContext
              items={fields.map((field) => field.id)}
              strategy={verticalListSortingStrategy}
            >
              <ol className={styles.fields} aria-label="Questions">
                {fields.map((field, index) => (
                  <SortableField
                    key={field.id}
                    field={field}
                    index={index}
                    total={fields.length}
                    active={field.id === activeId}
                    invalid={submitCount > 0 && Boolean(getIn(errors, `fields.${index}`))}
                    dropMark={dropMark(index)}
                    onOpen={() => onActivate(field.id)}
                    actions={actionsFor(field, index)}
                  />
                ))}
              </ol>
            </SortableContext>
          </DropCanvas>

          {submitCount > 0 && typeof errors.fields === 'string' && (
            <p className={styles.listError} role="alert">
              {errors.fields}
            </p>
          )}

          <div className={styles.addRow}>
            <Button variant="outline" icon={Plus} onClick={() => add(T.SHORT_TEXT)} disabled={full}>
              Add question
            </Button>
            <Button variant="ghost" icon={Plus} onClick={() => add(T.SECTION)} disabled={full}>
              Add section
            </Button>
          </div>
        </div>

        <aside className={styles.aside}>
          <Card
            title="Add a field"
            subtitle="Drag a field to its place in the form, or click to add it after the open question."
          >
            <div className={styles.paletteGroups}>
              {FIELD_GROUPS.map((group) => (
                <div key={group.key}>
                  <h3 className={styles.paletteTitle}>{group.label}</h3>
                  <ul className={styles.palette}>
                    {FIELD_TYPE_OPTIONS.filter((option) => option.group === group.key).map(
                      ({ value, short, icon }) => (
                        <PaletteItem
                          key={value}
                          type={value}
                          label={short}
                          icon={icon}
                          disabled={full}
                          onAdd={add}
                        />
                      ),
                    )}
                  </ul>
                </div>
              ))}
            </div>
          </Card>
          <Card title="This form">
            <dl className={styles.counts}>
              <div>
                <dt>Questions</dt>
                <dd>{questions.length}</dd>
              </div>
              <div>
                <dt>Required</dt>
                <dd>{questions.filter((field) => field.required).length}</dd>
              </div>
              <div>
                <dt>Sections</dt>
                <dd>{fields.length - questions.length}</dd>
              </div>
            </dl>
            <p className={styles.note}>
              Drag a question to reorder it, or focus its grip and press space, then the arrow keys.
            </p>
          </Card>
        </aside>
      </div>
      {/* On the body: the cards are stacking / containing blocks, which would offset it. */}
      {createPortal(
        <DragOverlay dropAnimation={null}>
          {paletteType ? <PaletteChip type={paletteType} /> : null}
        </DragOverlay>,
        document.body,
      )}
    </DndContext>
  );
};

export default FormBuilder;
