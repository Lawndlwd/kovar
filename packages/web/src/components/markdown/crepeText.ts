import { t } from '../../i18n/t'

const slash = (key: 'text' | 'quote' | 'divider' | 'code' | 'bulletedList' | 'numberedList' | 'toDoList') =>
  t(`components.markdown.slashCommands.${key}`)

const heading = (level: number) => ({ label: t('components.markdown.slashCommands.headingLevel', { level }) })

/** The page editor's own words (placeholder, + menu, toolbar, image, link and code blocks) in the app's
 *  language: the editor writes them in English unless told. */
export const CREPE_TEXT = {
  placeholder: { text: t('components.markdown.crepeText.placeholder') },
  blockEdit: {
    textGroup: {
      label: slash('text'),
      text: { label: slash('text') },
      h1: heading(1),
      h2: heading(2),
      h3: heading(3),
      h4: heading(4),
      h5: heading(5),
      h6: heading(6),
      quote: { label: slash('quote') },
      divider: { label: slash('divider') },
    },
    listGroup: {
      label: t('components.markdown.crepeText.lists'),
      bulletList: { label: slash('bulletedList') },
      orderedList: { label: slash('numberedList') },
      taskList: { label: slash('toDoList') },
    },
    advancedGroup: {
      label: t('components.markdown.crepeText.advanced'),
      image: { label: t('components.markdown.crepeText.image') },
      codeBlock: { label: slash('code') },
      table: { label: t('components.markdown.crepeText.table') },
      math: { label: t('components.markdown.crepeText.math') },
    },
  },
  toolbar: {
    boldLabel: t('components.markdown.crepeText.bold'),
    italicLabel: t('components.markdown.crepeText.italic'),
    strikethroughLabel: t('components.markdown.crepeText.strikethrough'),
    codeLabel: t('components.markdown.crepeText.inlineCode'),
    latexLabel: t('components.markdown.crepeText.inlineMath'),
    linkLabel: t('components.markdown.crepeText.link'),
  },
  imageBlock: {
    inlineUploadButton: t('components.markdown.crepeText.upload'),
    inlineUploadPlaceholderText: t('components.markdown.crepeText.orPasteLink'),
    blockUploadButton: t('components.markdown.crepeText.uploadFile'),
    blockUploadPlaceholderText: t('components.markdown.crepeText.orPasteLink'),
    blockConfirmButton: t('components.markdown.crepeText.confirm'),
    blockCaptionPlaceholderText: t('components.markdown.crepeText.caption'),
  },
  linkTooltip: { inputPlaceholder: t('components.markdown.crepeText.pasteLink') },
  codeMirror: {
    searchPlaceholder: t('components.markdown.crepeText.searchLanguage'),
    copyText: t('components.markdown.crepeText.copy'),
    noResultText: t('components.markdown.crepeText.noResult'),
    previewToggleText: (previewOnly: boolean) =>
      previewOnly ? t('components.markdown.crepeText.edit') : t('components.markdown.crepeText.hide'),
  },
}
