'use client';
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';

type Kind = 'ok' | 'err' | 'info' | 'ask';
interface Item {
  id: number;
  kind: Kind;
  title?: string;
  text: string;
  okLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  resolve?: (v: boolean) => void;
}
interface Api {
  /** Pop-up pemberitahuan. Sukses menutup sendiri; galat menunggu OK. */
  notify: (text: string, kind?: 'ok' | 'err' | 'info', title?: string) => void;
  /** Pop-up konfirmasi (pengganti confirm()). */
  ask: (text: string, opt?: { title?: string; okLabel?: string; cancelLabel?: string; danger?: boolean }) => Promise<boolean>;
}

const Ctx = createContext<Api>({ notify: () => {}, ask: async () => false });
export const usePopup = () => useContext(Ctx);

const ICON: Record<Kind, string> = { ok: '✓', err: '✕', info: 'i', ask: '?' };
const TITLE: Record<Kind, string> = { ok: 'Berhasil', err: 'Perhatian', info: 'Informasi', ask: 'Konfirmasi' };

export function PopupProvider({ children }: { children: React.ReactNode }) {
  const [list, setList] = useState<Item[]>([]);
  const seq = useRef(0);
  const prevFocus = useRef<HTMLElement | null>(null);

  const close = useCallback((id: number, v: boolean) => {
    setList((l) => {
      const it = l.find((x) => x.id === id);
      it?.resolve?.(v);
      return l.filter((x) => x.id !== id);
    });
  }, []);

  const notify = useCallback<Api['notify']>((text, kind = 'info', title) => {
    const id = ++seq.current;
    if (typeof document !== 'undefined') prevFocus.current = document.activeElement as HTMLElement;
    setList((l) => [...l.filter((x) => x.kind !== 'ask' && x.text !== text), { id, kind, text, title }]);
    if (kind === 'ok') setTimeout(() => setList((l) => l.filter((x) => x.id !== id)), 2600);
  }, []);

  const ask = useCallback<Api['ask']>(
    (text, opt) =>
      new Promise<boolean>((resolve) => {
        const id = ++seq.current;
        if (typeof document !== 'undefined') prevFocus.current = document.activeElement as HTMLElement;
        setList((l) => [...l, { id, kind: 'ask', text, ...opt, resolve }]);
      }),
    [],
  );

  const top = list[list.length - 1];

  useEffect(() => {
    if (!top) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close(top.id, false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [top, close]);

  useEffect(() => {
    if (!top && prevFocus.current && document.body.contains(prevFocus.current)) prevFocus.current.focus?.({ preventScroll: true } as any);
  }, [top]);

  return (
    <Ctx.Provider value={{ notify, ask }}>
      {children}
      {top && (
        <div className="pop-back" onMouseDown={(e) => e.target === e.currentTarget && top.kind !== 'ask' && close(top.id, false)}>
          <div className={`pop pop-${top.kind} ${top.danger ? 'danger' : ''}`} role={top.kind === 'err' || top.kind === 'ask' ? 'alertdialog' : 'dialog'} aria-modal="true" aria-live="assertive">
            <div className="pop-ico" aria-hidden="true">
              {ICON[top.kind]}
            </div>
            <h3>{top.title || TITLE[top.kind]}</h3>
            <p>{top.text}</p>
            <div className="pop-btns">
              {top.kind === 'ask' && (
                <button type="button" className="btn ghost" onClick={() => close(top.id, false)}>
                  {top.cancelLabel || 'Batal'}
                </button>
              )}
              <button type="button" className="btn" autoFocus onClick={() => close(top.id, true)}>
                {top.okLabel || (top.kind === 'ask' ? 'Lanjutkan' : 'OK')}
              </button>
            </div>
          </div>
        </div>
      )}
    </Ctx.Provider>
  );
}
