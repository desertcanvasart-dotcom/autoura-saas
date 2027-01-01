'use client'

import { useEditor, EditorContent, Editor } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import UnderlineExtension from '@tiptap/extension-underline'
import LinkExtension from '@tiptap/extension-link'
import Placeholder from '@tiptap/extension-placeholder'
import TextAlign from '@tiptap/extension-text-align'
// CRITICAL FIX: TextStyle is a NAMED export, not a default export
import { TextStyle } from '@tiptap/extension-text-style'
import { Color } from '@tiptap/extension-color'
import Highlight from '@tiptap/extension-highlight'
import FontFamily from '@tiptap/extension-font-family'
import { Extension } from '@tiptap/core'
import { useState, useCallback, useEffect, useRef } from 'react'
import {
  Bold,
  Italic,
  Underline as UnderlineIcon,
  List,
  ListOrdered,
  Link as LinkIcon,
  Undo,
  Redo,
  AlignLeft,
  AlignCenter,
  AlignRight,
  AlignJustify,
  Type,
  Palette,
  Highlighter,
  Code,
  ChevronDown,
  Check,
  X
} from 'lucide-react'
import { msg } from '@/lib/i18n/core'
import { useI18n } from '@/components/i18n/LanguageProvider'

// Custom FontSize extension
const FontSize = Extension.create({
  name: 'fontSize',

  addOptions() {
    return {
      types: ['textStyle'],
    }
  },

  addGlobalAttributes() {
    return [
      {
        types: this.options.types,
        attributes: {
          fontSize: {
            default: null,
            parseHTML: element => element.style.fontSize || null,
            renderHTML: attributes => {
              if (!attributes.fontSize) {
                return {}
              }
              return {
                style: `font-size: ${attributes.fontSize}`,
              }
            },
          },
        },
      },
    ]
  },

  addCommands() {
    return {
      setFontSize:
        (fontSize: string) =>
        ({ commands }) => {
          return commands.setMark('textStyle', { fontSize })
        },
      unsetFontSize:
        () =>
        ({ chain }) => {
          return chain()
            .setMark('textStyle', { fontSize: null })
            .removeEmptyTextStyle()
            .run()
        },
    }
  },
})

// Extend the Commands interface for TypeScript
declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    fontSize: {
      setFontSize: (fontSize: string) => ReturnType
      unsetFontSize: () => ReturnType
    }
  }
}

// Font families available
const FONT_FAMILIES = [
  { name: msg('Default'), value: '' },
  { name: 'Arial', value: 'Arial' },
  { name: 'Times New Roman', value: 'Times New Roman' },
  { name: 'Georgia', value: 'Georgia' },
  { name: 'Verdana', value: 'Verdana' },
  { name: 'Courier New', value: 'Courier New' },
  { name: 'Trebuchet MS', value: 'Trebuchet MS' },
  { name: 'Comic Sans MS', value: 'Comic Sans MS' },
  { name: 'Impact', value: 'Impact' },
  { name: 'Tahoma', value: 'Tahoma' },
]

// Font sizes available
const FONT_SIZES = [
  { name: msg('Small'), value: '12px' },
  { name: msg('Normal'), value: '14px' },
  { name: msg('Medium'), value: '16px' },
  { name: msg('Large'), value: '18px' },
  { name: msg('X-Large'), value: '24px' },
  { name: msg('XX-Large'), value: '32px' },
]

// Common colors for text and highlight
const COLORS = [
  { name: msg('Black'), value: '#000000' },
  { name: msg('Dark Gray'), value: '#4B5563' },
  { name: msg('Gray'), value: '#9CA3AF' },
  { name: msg('Red'), value: '#EF4444' },
  { name: msg('Orange'), value: '#F97316' },
  { name: msg('Yellow'), value: '#EAB308' },
  { name: msg('Green'), value: '#22C55E' },
  { name: msg('Teal'), value: '#14B8A6' },
  { name: msg('Blue'), value: '#3B82F6' },
  { name: msg('Indigo'), value: '#6366F1' },
  { name: msg('Purple'), value: '#A855F7' },
  { name: msg('Pink'), value: '#EC4899' },
]

const HIGHLIGHT_COLORS = [
  { name: msg('None'), value: '' },
  { name: msg('Yellow'), value: '#FEF08A' },
  { name: msg('Green'), value: '#BBF7D0' },
  { name: msg('Blue'), value: '#BFDBFE' },
  { name: msg('Pink'), value: '#FBCFE8' },
  { name: msg('Purple'), value: '#E9D5FF' },
  { name: msg('Orange'), value: '#FED7AA' },
  { name: msg('Gray'), value: '#E5E7EB' },
]

interface RichTextEditorProps {
  content: string
  onChange: (html: string) => void
  placeholder?: string
  minHeight?: string
  maxHeight?: string
  className?: string
}

// Dropdown component for font family and size
function Dropdown({ 
  fonts = false, 
  value, 
  options, 
  onChange,
  icon: Icon,
  editor
}: { 
  /** Each option is shown in its own font. */
  fonts?: boolean
  value: string
  options: { name: string; value: string }[]
  onChange: (value: string) => void
  icon?: React.ComponentType<{ className?: string }>
  editor: Editor
}) {
  const { t } = useI18n()
  const [isOpen, setIsOpen] = useState(false)
  const dropdownRef = useRef<HTMLDivElement>(null)
  const selectedOption = options.find(o => o.value === value) || options[0]

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false)
      }
    }

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside)
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [isOpen])

  const handleSelect = (optionValue: string) => {
    setIsOpen(false)
    
    // Use requestAnimationFrame + setTimeout for reliable focus restoration
    requestAnimationFrame(() => {
      editor.commands.focus()
      setTimeout(() => {
        onChange(optionValue)
      }, 10)
    })
  }

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        type="button"
        onMouseDown={(e) => {
          e.preventDefault()
          e.stopPropagation()
          setIsOpen(!isOpen)
        }}
        className="flex items-center gap-1 px-2 py-1 text-xs text-gray-700 hover:bg-gray-100 rounded border border-gray-200 min-w-[90px]"
      >
        {Icon && <Icon className="w-3 h-3" />}
        <span className="truncate flex-1 text-left">{t(selectedOption.name, undefined, 'text')}</span>
        <ChevronDown className="w-3 h-3 flex-shrink-0" />
      </button>
      
      {isOpen && (
        <div className="absolute top-full left-0 mt-1 bg-white border border-gray-200 rounded-lg shadow-lg z-[100] min-w-[140px] max-h-[200px] overflow-y-auto">
          {options.map((option) => (
            <button
              key={option.value || 'default'}
              type="button"
              onMouseDown={(e) => {
                e.preventDefault()
                e.stopPropagation()
              }}
              onClick={(e) => {
                e.preventDefault()
                e.stopPropagation()
                handleSelect(option.value)
              }}
              className="w-full px-3 py-1.5 text-left text-xs hover:bg-gray-100 flex items-center gap-2"
              style={fonts ? { fontFamily: option.value || 'inherit' } : {}}
            >
              {option.value === value && <Check className="w-3 h-3 text-primary-600" />}
              {option.value !== value && <span className="w-3" />}
              {t(option.name, undefined, 'text')}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

// Color picker dropdown
function ColorPicker({
  colors,
  value,
  onChange,
  icon: Icon,
  label,
  editor
}: {
  colors: { name: string; value: string }[]
  value: string
  onChange: (value: string) => void
  icon: React.ComponentType<{ className?: string }>
  label: string
  editor: Editor
}) {
  const { t } = useI18n()
  const [isOpen, setIsOpen] = useState(false)
  const pickerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (pickerRef.current && !pickerRef.current.contains(event.target as Node)) {
        setIsOpen(false)
      }
    }

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside)
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [isOpen])

  const handleSelect = (colorValue: string) => {
    setIsOpen(false)
    
    requestAnimationFrame(() => {
      editor.commands.focus()
      setTimeout(() => {
        onChange(colorValue)
      }, 10)
    })
  }

  return (
    <div className="relative" ref={pickerRef}>
      <button
        type="button"
        onMouseDown={(e) => {
          e.preventDefault()
          e.stopPropagation()
          setIsOpen(!isOpen)
        }}
        className="flex items-center gap-1 p-1.5 text-gray-600 hover:bg-gray-100 rounded"
        title={label}
      >
        <Icon className="w-4 h-4" />
        <div 
          className="w-3 h-1 rounded-sm" 
          style={{ backgroundColor: value || '#000000' }}
        />
      </button>
      
      {isOpen && (
        <div className="absolute top-full left-0 mt-1 bg-white border border-gray-200 rounded-lg shadow-lg z-[100] p-2">
          <div className="grid grid-cols-4 gap-1">
            {colors.map((color) => (
              <button
                key={color.value || 'none'}
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault()
                  e.stopPropagation()
                }}
                onClick={(e) => {
                  e.preventDefault()
                  e.stopPropagation()
                  handleSelect(color.value)
                }}
                className={`w-6 h-6 rounded border ${
                  color.value === value 
                    ? 'ring-2 ring-primary-500 ring-offset-1' 
                    : 'border-gray-200 hover:border-gray-400'
                }`}
                style={{ backgroundColor: color.value || '#ffffff' }}
                title={t(color.name, undefined, 'colour')}
              >
                {!color.value && (
                  <X className="w-4 h-4 text-gray-400 mx-auto" />
                )}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

// Link modal component
function LinkModal({ 
  isOpen, 
  onClose, 
  onSubmit, 
  initialUrl 
}: { 
  isOpen: boolean
  onClose: () => void
  onSubmit: (url: string) => void
  initialUrl: string
}) {
  const { t } = useI18n()
  const [url, setUrl] = useState(initialUrl)

  useEffect(() => {
    setUrl(initialUrl)
  }, [initialUrl])

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="fixed inset-0 bg-black/20" onClick={onClose} />
      <div className="relative bg-white rounded-lg shadow-lg p-4 w-[360px]">
        <h3 className="text-sm font-medium text-gray-900 mb-3">{t('Insert Link')}</h3>
        <input
          type="url"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://example.com"
          className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent"
          autoFocus
        />
        <div className="flex justify-end gap-2 mt-4">
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 text-sm text-gray-600 hover:bg-gray-100 rounded-lg"
          >
            {t('Cancel')}
          </button>
          <button
            type="button"
            onClick={() => {
              onSubmit(url)
              onClose()
            }}
            className="px-3 py-1.5 text-sm bg-primary-600 text-white rounded-lg hover:bg-primary-700"
          >
            {t('Insert')}
          </button>
        </div>
      </div>
    </div>
  )
}

// HTML editor modal
function HtmlEditorModal({
  isOpen,
  onClose,
  html,
  onSave
}: {
  isOpen: boolean
  onClose: () => void
  html: string
  onSave: (html: string) => void
}) {
  const { t } = useI18n()
  const [editedHtml, setEditedHtml] = useState(html)

  useEffect(() => {
    setEditedHtml(html)
  }, [html])

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-black/30" onClick={onClose} />
      <div className="relative bg-white rounded-lg shadow-xl w-full max-w-3xl max-h-[80vh] flex flex-col">
        <div className="flex items-center justify-between p-4 border-b">
          <h3 className="text-lg font-medium text-gray-900">{t('Edit HTML Source')}</h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-gray-400 hover:text-gray-600 rounded"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="flex-1 p-4 overflow-hidden">
          <textarea
            value={editedHtml}
            onChange={(e) => setEditedHtml(e.target.value)}
            className="w-full h-full min-h-[300px] px-3 py-2 text-sm font-mono border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent resize-none"
            spellCheck={false}
          />
        </div>
        <div className="flex justify-end gap-2 p-4 border-t">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm text-gray-600 hover:bg-gray-100 rounded-lg"
          >
            {t('Cancel')}
          </button>
          <button
            type="button"
            onClick={() => {
              onSave(editedHtml)
              onClose()
            }}
            className="px-4 py-2 text-sm bg-primary-600 text-white rounded-lg hover:bg-primary-700"
          >
            {t('Apply Changes')}
          </button>
        </div>
      </div>
    </div>
  )
}

// Toolbar button component
function ToolbarButton({
  onClick,
  isActive,
  disabled,
  title,
  children
}: {
  onClick: () => void
  isActive?: boolean
  disabled?: boolean
  title: string
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      onMouseDown={(e) => {
        e.preventDefault()
        onClick()
      }}
      disabled={disabled}
      title={title}
      className={`p-1.5 rounded transition-colors ${
        isActive 
          ? 'bg-primary-100 text-primary-700' 
          : 'text-gray-600 hover:bg-gray-100'
      } ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`}
    >
      {children}
    </button>
  )
}

// Toolbar divider
function ToolbarDivider() {
  return <div className="w-px h-6 bg-gray-200 mx-1" />
}

// Main toolbar component
function EditorToolbar({ editor }: { editor: Editor }) {
  const { t } = useI18n()
  const [showLinkModal, setShowLinkModal] = useState(false)
  const [showHtmlModal, setShowHtmlModal] = useState(false)

  const setLink = useCallback((url: string) => {
    if (url === '') {
      editor.chain().focus().extendMarkRange('link').unsetLink().run()
      return
    }
    editor.chain().focus().extendMarkRange('link').setLink({ href: url }).run()
  }, [editor])

  // Get current values with safe fallbacks
  const currentFontFamily = editor.getAttributes('textStyle').fontFamily || ''
  const currentFontSize = editor.getAttributes('textStyle').fontSize || '14px'
  const currentColor = editor.getAttributes('textStyle').color || '#000000'
  const currentHighlight = editor.getAttributes('highlight').color || ''

  return (
    <>
      <div className="flex flex-wrap items-center gap-0.5 p-2 border-b border-gray-200 bg-gray-50/50">
        {/* Font Family */}
        <Dropdown
          fonts
          value={currentFontFamily}
          options={FONT_FAMILIES}
          onChange={(value) => {
            if (value) {
              editor.chain().focus().setFontFamily(value).run()
            } else {
              editor.chain().focus().unsetFontFamily().run()
            }
          }}
          icon={Type}
          editor={editor}
        />

        {/* Font Size */}
        <Dropdown
          value={currentFontSize}
          options={FONT_SIZES}
          onChange={(value) => {
            editor.chain().focus().setFontSize(value).run()
          }}
          editor={editor}
        />

        <ToolbarDivider />

        {/* Basic Formatting */}
        <ToolbarButton
          onClick={() => editor.chain().focus().toggleBold().run()}
          isActive={editor.isActive('bold')}
          title={t('Bold (Ctrl+B)')}
        >
          <Bold className="w-4 h-4" />
        </ToolbarButton>

        <ToolbarButton
          onClick={() => editor.chain().focus().toggleItalic().run()}
          isActive={editor.isActive('italic')}
          title={t('Italic (Ctrl+I)')}
        >
          <Italic className="w-4 h-4" />
        </ToolbarButton>

        <ToolbarButton
          onClick={() => editor.chain().focus().toggleUnderline().run()}
          isActive={editor.isActive('underline')}
          title={t('Underline (Ctrl+U)')}
        >
          <UnderlineIcon className="w-4 h-4" />
        </ToolbarButton>

        <ToolbarDivider />

        {/* Text Color */}
        <ColorPicker
          colors={COLORS}
          value={currentColor}
          onChange={(color) => {
            editor.chain().focus().setColor(color).run()
          }}
          icon={Palette}
          label={t('Text Color')}
          editor={editor}
        />

        {/* Highlight Color */}
        <ColorPicker
          colors={HIGHLIGHT_COLORS}
          value={currentHighlight}
          onChange={(color) => {
            if (color) {
              editor.chain().focus().toggleHighlight({ color }).run()
            } else {
              editor.chain().focus().unsetHighlight().run()
            }
          }}
          icon={Highlighter}
          label={t('Highlight Color')}
          editor={editor}
        />

        <ToolbarDivider />

        {/* Alignment */}
        <ToolbarButton
          onClick={() => editor.chain().focus().setTextAlign('left').run()}
          isActive={editor.isActive({ textAlign: 'left' })}
          title={t('Align Left')}
        >
          <AlignLeft className="w-4 h-4" />
        </ToolbarButton>

        <ToolbarButton
          onClick={() => editor.chain().focus().setTextAlign('center').run()}
          isActive={editor.isActive({ textAlign: 'center' })}
          title={t('Align Center')}
        >
          <AlignCenter className="w-4 h-4" />
        </ToolbarButton>

        <ToolbarButton
          onClick={() => editor.chain().focus().setTextAlign('right').run()}
          isActive={editor.isActive({ textAlign: 'right' })}
          title={t('Align Right')}
        >
          <AlignRight className="w-4 h-4" />
        </ToolbarButton>

        <ToolbarButton
          onClick={() => editor.chain().focus().setTextAlign('justify').run()}
          isActive={editor.isActive({ textAlign: 'justify' })}
          title={t('Justify')}
        >
          <AlignJustify className="w-4 h-4" />
        </ToolbarButton>

        <ToolbarDivider />

        {/* Lists */}
        <ToolbarButton
          onClick={() => editor.chain().focus().toggleBulletList().run()}
          isActive={editor.isActive('bulletList')}
          title={t('Bullet List')}
        >
          <List className="w-4 h-4" />
        </ToolbarButton>

        <ToolbarButton
          onClick={() => editor.chain().focus().toggleOrderedList().run()}
          isActive={editor.isActive('orderedList')}
          title={t('Numbered List')}
        >
          <ListOrdered className="w-4 h-4" />
        </ToolbarButton>

        <ToolbarDivider />

        {/* Link */}
        <ToolbarButton
          onClick={() => setShowLinkModal(true)}
          isActive={editor.isActive('link')}
          title={t('Insert Link')}
        >
          <LinkIcon className="w-4 h-4" />
        </ToolbarButton>

        {/* HTML Source */}
        <ToolbarButton
          onClick={() => setShowHtmlModal(true)}
          title={t('Edit HTML Source')}
        >
          <Code className="w-4 h-4" />
        </ToolbarButton>

        <ToolbarDivider />

        {/* Undo/Redo */}
        <ToolbarButton
          onClick={() => editor.chain().focus().undo().run()}
          disabled={!editor.can().undo()}
          title={t('Undo (Ctrl+Z)')}
        >
          <Undo className="w-4 h-4" />
        </ToolbarButton>

        <ToolbarButton
          onClick={() => editor.chain().focus().redo().run()}
          disabled={!editor.can().redo()}
          title={t('Redo (Ctrl+Y)')}
        >
          <Redo className="w-4 h-4" />
        </ToolbarButton>
      </div>

      {/* Link Modal */}
      <LinkModal
        isOpen={showLinkModal}
        onClose={() => setShowLinkModal(false)}
        onSubmit={setLink}
        initialUrl={editor.getAttributes('link').href || ''}
      />

      {/* HTML Editor Modal */}
      <HtmlEditorModal
        isOpen={showHtmlModal}
        onClose={() => setShowHtmlModal(false)}
        html={editor.getHTML()}
        onSave={(html) => editor.commands.setContent(html)}
      />
    </>
  )
}

// ============================================================================
// MAIN RICH TEXT EDITOR COMPONENT
// ============================================================================

export default function RichTextEditor({
  content,
  onChange,
  placeholder,
  minHeight = '200px',
  maxHeight = '400px',
  className = ''
}: RichTextEditorProps) {
  const { t } = useI18n()
  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      // 1. StarterKit provides basic functionality
      StarterKit.configure({
        heading: false,
        bulletList: {
          keepMarks: true,
          keepAttributes: false,
        },
        orderedList: {
          keepMarks: true,
          keepAttributes: false,
        },
      }),
      
      // 2. Underline extension (renamed import to avoid conflict)
      UnderlineExtension,
      
      // 3. Link extension (renamed import to avoid conflict)
      LinkExtension.configure({
        openOnClick: false,
        HTMLAttributes: {
          class: 'text-primary-600 underline',
        },
      }),
      
      // 4. Placeholder
      Placeholder.configure({
        placeholder: placeholder ?? t('Start typing...'),
      }),
      
      // 5. Text alignment
      TextAlign.configure({
        types: ['paragraph', 'heading'],
      }),
      
      // 6. CRITICAL: TextStyle MUST be added BEFORE Color, FontFamily, FontSize
      // This creates the 'textStyle' mark that the others depend on
      TextStyle,
      
      // 7. Color (depends on TextStyle)
      Color.configure({
        types: ['textStyle'],
      }),
      
      // 8. Highlight (multicolor)
      Highlight.configure({
        multicolor: true,
      }),
      
      // 9. FontFamily (depends on TextStyle)
      FontFamily.configure({
        types: ['textStyle'],
      }),
      
      // 10. Custom FontSize extension (depends on TextStyle)
      FontSize,
    ],
    content,
    onUpdate: ({ editor }) => {
      onChange(editor.getHTML())
    },
    editorProps: {
      attributes: {
        class: 'prose prose-sm max-w-none focus:outline-none',
        style: `min-height: ${minHeight}; max-height: ${maxHeight}; overflow-y: auto; padding: 12px;`,
      },
    },
  })

  // Update content when prop changes (for signatures/templates)
  useEffect(() => {
    if (editor && content !== editor.getHTML()) {
      editor.commands.setContent(content)
    }
  }, [content, editor])

  if (!editor) {
    return (
      <div className={`border border-gray-200 rounded-lg ${className}`}>
        <div className="h-10 bg-gray-50/50 border-b border-gray-200 animate-pulse" />
        <div style={{ minHeight }} className="p-3 animate-pulse">
          <div className="h-4 bg-gray-100 rounded w-3/4 mb-2" />
          <div className="h-4 bg-gray-100 rounded w-1/2" />
        </div>
      </div>
    )
  }

  return (
    <div className={`border border-gray-200 rounded-lg overflow-hidden bg-white ${className}`}>
      <EditorToolbar editor={editor} />
      <EditorContent editor={editor} />
      <style jsx global>{`
        .ProseMirror {
          outline: none;
        }
        .ProseMirror p {
          margin: 0.25rem 0;
        }
        .ProseMirror ul {
          list-style-type: disc;
          padding-left: 1.5rem;
          margin: 0.5rem 0;
        }
        .ProseMirror ol {
          list-style-type: decimal;
          padding-left: 1.5rem;
          margin: 0.5rem 0;
        }
        .ProseMirror li {
          margin: 0.25rem 0;
        }
        .ProseMirror li p {
          margin: 0;
        }
        .ProseMirror a {
          color: #4f7942;
          text-decoration: underline;
        }
        .ProseMirror mark {
          border-radius: 0.25rem;
          padding: 0.125rem 0;
        }
        .ProseMirror p.is-editor-empty:first-child::before {
          color: #9ca3af;
          content: attr(data-placeholder);
          float: left;
          height: 0;
          pointer-events: none;
        }
      `}</style>
    </div>
  )
}

// Export a simpler version for signatures
export function SignatureEditor({
  content,
  onChange,
  placeholder
}: {
  content: string
  onChange: (html: string) => void
  placeholder?: string
}) {
  const { t } = useI18n()
  return (
    <RichTextEditor
      content={content}
      onChange={onChange}
      placeholder={placeholder ?? t('Create your email signature...')}
      minHeight="150px"
      maxHeight="300px"
    />
  )
}

// Export a version for templates
export function TemplateEditor({
  content,
  onChange,
  placeholder
}: {
  content: string
  onChange: (html: string) => void
  placeholder?: string
}) {
  const { t } = useI18n()
  return (
    <RichTextEditor
      content={content}
      onChange={onChange}
      placeholder={placeholder ?? t('Create your email template...')}
      minHeight="250px"
      maxHeight="500px"
    />
  )
}