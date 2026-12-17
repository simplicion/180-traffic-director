'use client';

import React, { useState, useRef, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, X } from 'lucide-react';
import clsx from 'clsx';

export interface SelectOption {
    label: string;
    value: string;
    displayLabel?: string;
    icon?: React.ReactNode;
}

export interface CustomSelectProps {
    value?: any;
    onChange: any;
    options?: (string | SelectOption)[];
    placeholder?: string;
    error?: string;
    label?: string;
    searchable?: boolean;
    creatable?: boolean;
    className?: string;
    children?: React.ReactNode;
    id?: string;
    name?: string;
    title?: string;
    style?: React.CSSProperties;
    required?: boolean;
    disabled?: boolean;
    size?: 'sm' | 'md' | 'lg';
    icon?: React.ReactNode;
    activeHighlight?: boolean;
    clearable?: boolean;
    onClear?: () => void;
}

export default function CustomSelect({ 
    value, 
    onChange, 
    options = [], 
    placeholder = "Select an option", 
    error, 
    label,
    searchable = true,
    creatable = false,
    className,
    children,
    id,
    name,
    title,
    style,
    required,
    disabled,
    size = 'md',
    icon,
    activeHighlight = false,
    clearable = false,
    onClear,
}: CustomSelectProps) {
    const [isOpen, setIsOpen] = useState(false);
    const [search, setSearch] = useState('');
    const [menuPos, setMenuPos] = useState<{ top: number; left: number; width: number; openUpward: boolean } | null>(null);
    const containerRef = useRef<HTMLDivElement>(null);
    const triggerRef = useRef<HTMLDivElement>(null);
    const menuRef = useRef<HTMLDivElement>(null);
    const inputRef = useRef<HTMLInputElement>(null);

    const updateMenuPosition = useCallback(() => {
        if (!triggerRef.current || typeof window === 'undefined') return;
        const rect = triggerRef.current.getBoundingClientRect();
        const estimatedMenuHeight = 260;
        const spaceBelow = window.innerHeight - rect.bottom;
        const openUpward = spaceBelow < estimatedMenuHeight && rect.top > spaceBelow;
        const clampedLeft = Math.max(8, Math.min(rect.left, window.innerWidth - Math.min(rect.width, window.innerWidth - 16) - 8));
        setMenuPos({
            top: openUpward ? rect.top - 4 : rect.bottom + 4,
            left: clampedLeft,
            width: rect.width,
            openUpward,
        });
    }, []);

    // Normalize options to { label, value } objects
    const normalizedOptions: SelectOption[] = options.map(opt => 
        typeof opt === 'string' ? { label: opt, value: opt } : opt
    );

    // Extract options recursively from children (supports <option> and <optgroup>)
    if (children) {
        const extractChildOptions = (nodes: React.ReactNode) => {
            React.Children.toArray(nodes).forEach((child: any) => {
                if (!React.isValidElement(child)) return;
                const props = child.props as any;
                if (child.type === 'option') {
                    normalizedOptions.push({
                        value: props.value !== undefined ? String(props.value) : String(props.children ?? ''),
                        label: String(props.children ?? props.value ?? '')
                    });
                } else if (props?.children) {
                    extractChildOptions(props.children);
                }
            });
        };
        extractChildOptions(children);
    }

    const primitiveValue = value != null ? String(value) : '';
    const selectedOption = normalizedOptions.find(opt => opt.value === primitiveValue);
    const displayValue = selectedOption ? (selectedOption.displayLabel || selectedOption.label) : (primitiveValue || '');
    const isSelected = Boolean(primitiveValue && primitiveValue !== '' && primitiveValue !== '7d');

    const handleSelect = (val: string) => {
        const hybridVal = new String(val) as any;
        hybridVal.target = { value: val };
        
        onChange(hybridVal);
        setIsOpen(false);
        setSearch('');
    };

    const handleClear = (e: React.MouseEvent) => {
        e.stopPropagation();
        if (onClear) {
            onClear();
        } else {
            handleSelect('');
        }
    };

    useEffect(() => {
        if (!isOpen) return;
        updateMenuPosition();
        window.addEventListener('resize', updateMenuPosition);
        window.addEventListener('scroll', updateMenuPosition, true);
        return () => {
            window.removeEventListener('resize', updateMenuPosition);
            window.removeEventListener('scroll', updateMenuPosition, true);
        };
    }, [isOpen, updateMenuPosition]);

    useEffect(() => {
        function handleClickOutside(event: MouseEvent) {
            const targetNode = event.target as Node;
            const insideContainer = Boolean(containerRef.current && containerRef.current.contains(targetNode));
            const insideMenu = Boolean(menuRef.current && menuRef.current.contains(targetNode));
            if (!insideContainer && !insideMenu) {
                if (isOpen) {
                    if (creatable && search.trim() && search.trim() !== primitiveValue) {
                        handleSelect(search.trim());
                    } else {
                        setIsOpen(false);
                        setSearch('');
                    }
                }
            }
        }
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, [isOpen, search, creatable, primitiveValue]);

    const query = searchable ? search.trim().toLowerCase() : '';
    const filteredOptions = query 
        ? normalizedOptions.filter(opt => 
            String(opt.label ?? '').toLowerCase().includes(query) ||
            String(opt.value ?? '').toLowerCase().includes(query) ||
            String(opt.displayLabel ?? '').toLowerCase().includes(query)
        ).sort((a, b) => {
            const labelA = String(a.label ?? '').toLowerCase();
            const labelB = String(b.label ?? '').toLowerCase();
            const aStarts = labelA.startsWith(query);
            const bStarts = labelB.startsWith(query);
            if (aStarts && !bStarts) return -1;
            if (!aStarts && bStarts) return 1;
            return 0;
        })
        : normalizedOptions;

    const exactMatchExists = normalizedOptions.some(
        opt => String(opt.label ?? '').toLowerCase() === query
    );

    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (!searchable && !creatable) return;
        const newVal = e.target.value;
        setSearch(newVal);
        if (!isOpen) setIsOpen(true);
        if (creatable) {
            const hybridVal = new String(newVal) as any;
            hybridVal.target = { value: newVal };
            onChange(hybridVal);
        }
    };

    const hasExplicitWidth = className && /(^|\s)(w-|min-w-|max-w-)/.test(className);

    return (
        <div className={clsx("relative", !hasExplicitWidth && "w-full", className)} ref={containerRef}>
            {label && <label className="text-xs font-semibold text-gray-500 uppercase mb-1 block">{label}</label>}
            
            {/* Trigger Input */}
            <div
                ref={triggerRef}
                onClick={() => {
                    if (disabled) return;
                    if (!searchable && !creatable) {
                        setIsOpen((prev) => !prev);
                        return;
                    }
                    if (!isOpen) {
                        setIsOpen(true);
                        setSearch('');
                    }
                    inputRef.current?.focus();
                }}
                className={clsx(
                    "flex items-center justify-between w-full rounded-xl border text-left transition-all outline-none cursor-pointer select-none",
                    size === 'sm' ? "px-2.5 py-1.5 text-xs min-h-[34px]" : "px-3.5 py-2 text-sm min-h-[40px]",
                    isOpen 
                        ? "border-violet-500 ring-2 ring-violet-500/20 bg-white dark:bg-slate-900" 
                        : (activeHighlight && isSelected
                            ? "bg-violet-50/70 dark:bg-violet-950/40 border-violet-300 dark:border-violet-700 text-violet-900 dark:text-violet-200 font-medium shadow-2xs"
                            : "bg-white dark:bg-slate-900 border-gray-200/90 dark:border-slate-800 text-gray-700 dark:text-gray-200 hover:border-gray-300 dark:hover:border-slate-700 hover:bg-gray-50/60 dark:hover:bg-slate-800/60"
                        ),
                    error ? "border-red-500" : "",
                    disabled && "opacity-50 cursor-not-allowed bg-gray-50 dark:bg-slate-800/50"
                )}
            >
                <div className="flex items-center gap-1.5 min-w-0 flex-1 mr-1">
                    {icon && <span className="shrink-0 text-gray-400 dark:text-gray-500">{icon}</span>}
                    <input
                        ref={inputRef}
                        id={id}
                        title={title}
                        required={required}
                        disabled={disabled}
                        readOnly={!searchable && !creatable}
                        type="text"
                        placeholder={searchable && isOpen ? (displayValue || placeholder) : placeholder}
                        value={searchable && isOpen ? search : displayValue}
                        onChange={handleInputChange}
                        onFocus={() => {
                            if (!disabled && (searchable || creatable)) {
                                setIsOpen(true);
                                setSearch('');
                            }
                        }}
                        onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                                e.preventDefault();
                                if (search.trim()) {
                                    const matched = filteredOptions.find(o => String(o.label).toLowerCase() === search.trim().toLowerCase());
                                    if (matched) {
                                        handleSelect(matched.value);
                                    } else if (creatable) {
                                        handleSelect(search.trim());
                                    } else if (filteredOptions.length > 0) {
                                        handleSelect(filteredOptions[0].value);
                                    }
                                } else if (filteredOptions.length > 0) {
                                    handleSelect(filteredOptions[0].value);
                                }
                            } else if (e.key === 'Escape') {
                                setIsOpen(false);
                                setSearch('');
                            }
                        }}
                        className={clsx(
                            "w-full outline-none bg-transparent truncate cursor-pointer",
                            !primitiveValue && !isOpen && "text-gray-400 dark:text-gray-500",
                            size === 'sm' ? "text-xs" : "text-sm"
                        )}
                    />
                </div>

                <div className="flex items-center gap-1 shrink-0">
                    {clearable && isSelected && !disabled && (
                        <button
                            type="button"
                            onClick={handleClear}
                            className="p-0.5 hover:bg-gray-200 dark:hover:bg-slate-700 rounded text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 cursor-pointer"
                            title="Clear"
                        >
                            <X className="w-3 h-3" />
                        </button>
                    )}
                    <ChevronDown 
                        className={clsx("w-3.5 h-3.5 text-gray-400 shrink-0 transition-transform duration-200", isOpen && "rotate-180")} 
                        onClick={(e) => {
                            e.stopPropagation();
                            if (disabled) return;
                            if (!isOpen) {
                                setIsOpen(true);
                                setSearch('');
                                inputRef.current?.focus();
                            } else {
                                setIsOpen(false);
                                setSearch('');
                            }
                        }} 
                    />
                </div>
            </div>
            
            {error && <p className="text-xs text-red-500 mt-1">{error}</p>}

            {/* Dropdown Menu (Portaled to body above all modals & drawers) */}
            {isOpen && menuPos && typeof document !== 'undefined' && createPortal(
                <div
                    ref={menuRef}
                    onMouseDown={(e) => e.stopPropagation()}
                    style={{
                        position: 'fixed',
                        top: menuPos.top,
                        left: menuPos.left,
                        minWidth: menuPos.width,
                        maxWidth: Math.min(window.innerWidth - 16, Math.max(menuPos.width, 340)),
                        transform: menuPos.openUpward ? 'translateY(-100%)' : undefined,
                        zIndex: 250000,
                        pointerEvents: 'auto',
                    }}
                    className="bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 rounded-xl shadow-2xl max-h-60 overflow-hidden flex flex-col animate-in fade-in-50 zoom-in-95 duration-100"
                >
                    <div className="overflow-y-auto p-1 flex-1">
                        {filteredOptions.length > 0 && (
                            filteredOptions.map((opt, idx) => {
                                const isOptSelected = primitiveValue === opt.value;
                                return (
                                    <button
                                        key={`${opt.value}-${opt.label}-${idx}`}
                                        type="button"
                                        onClick={() => handleSelect(opt.value)}
                                        className={clsx(
                                            "w-full text-left px-2.5 py-1.5 text-xs rounded-lg flex items-center justify-between transition-colors whitespace-nowrap cursor-pointer",
                                            isOptSelected ? "bg-violet-50/80 dark:bg-violet-950/60 text-violet-700 dark:text-violet-300 font-semibold" : "text-gray-700 dark:text-gray-200 hover:bg-gray-100/80 dark:hover:bg-slate-800"
                                        )}
                                    >
                                        <div className="flex items-center gap-1.5 truncate">
                                            {opt.icon && <span className="shrink-0">{opt.icon}</span>}
                                            <span className="truncate">{opt.label}</span>
                                        </div>
                                        {isOptSelected && <Check className="w-3.5 h-3.5 text-violet-600 dark:text-violet-400 shrink-0 ml-2" />}
                                    </button>
                                );
                            })
                        )}
                        
                        {creatable && search.trim() !== '' && !exactMatchExists && (
                            <button
                                type="button"
                                onClick={() => handleSelect(search.trim())}
                                className="w-full text-left px-2.5 py-1.5 text-xs rounded-lg hover:bg-violet-50 dark:hover:bg-slate-800 text-violet-700 dark:text-violet-300 font-medium flex items-center gap-2 cursor-pointer"
                            >
                                <span className="opacity-75">Create</span> &quot;{search.trim()}&quot;
                            </button>
                        )}

                        {filteredOptions.length === 0 && (!creatable || search.trim() === '') && (
                            <div className="p-3 text-xs text-gray-500 dark:text-gray-400 text-center">No options found</div>
                        )}
                    </div>
                </div>,
                document.body
            )}
        </div>
    );
}
