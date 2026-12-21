import { useRef, useState } from 'react';
import { COMPANY_CRAFT_VESSELS, describeVesselParts, getVesselSelection } from '../utils/companyCraftVessels';

const STORAGE_PREFIX = 'ffxiv-workshop-configurations:';

function readConfigurations(storageKey, vessel) {
  const data = JSON.parse(localStorage.getItem(storageKey) || '[]');
  if (!Array.isArray(data)) return [];
  return data.filter(entry => {
    if (!entry || typeof entry.name !== 'string' || !entry.name.trim() ||
      !Array.isArray(entry.partIds) || entry.partIds.length !== vessel.slots.length ||
      !entry.partIds.some(Boolean) || !Number.isInteger(entry.count) || entry.count < 1 || entry.count > 99) return false;
    const validIds = getVesselSelection(vessel, entry.partIds.join(','));
    return validIds.every((id, index) => id === entry.partIds[index]);
  });
}

function normalizeName(name) {
  return name.normalize('NFKC').trim().toLocaleLowerCase('zh-Hant');
}

export default function VesselConfigurations({ category, partIds, count, suggestedName, onApply }) {
  const vessel = COMPANY_CRAFT_VESSELS[category];
  const storageKey = STORAGE_PREFIX + category;
  const dialog = useRef(null);
  const nameField = useRef(null);
  const [entries, setEntries] = useState([]);
  const [name, setName] = useState('');
  const [status, setStatus] = useState('');
  const [pendingDelete, setPendingDelete] = useState('');

  function open() {
    setName(suggestedName);
    setPendingDelete('');
    try {
      setEntries(readConfigurations(storageKey, vessel));
      setStatus('');
    } catch {
      setEntries([]);
      setStatus('無法讀取這個瀏覽器的常用配置。');
    }
    dialog.current.showModal();
    nameField.current.focus();
  }

  function save(event) {
    event.preventDefault();
    const label = name.trim();
    if (!label || !partIds.some(Boolean)) {
      setStatus(label ? '請至少選一個部件。' : '請輸入配置名稱。');
      return;
    }
    try {
      const existing = readConfigurations(storageKey, vessel);
      if (existing.some(entry => normalizeName(entry.name) === normalizeName(label))) {
        setStatus('已有同名配置，請換個名稱。');
        return;
      }
      const next = [{ name: label, partIds, count }, ...existing];
      localStorage.setItem(storageKey, JSON.stringify(next));
      setEntries(next);
      setName('');
      setPendingDelete('');
      setStatus(`已儲存「${label}」。`);
    } catch {
      setStatus('無法儲存這次配置，請確認瀏覽器允許本機儲存。');
    }
  }

  function remove(label) {
    try {
      const next = readConfigurations(storageKey, vessel).filter(entry => entry.name !== label);
      localStorage.setItem(storageKey, JSON.stringify(next));
      setEntries(next);
      setPendingDelete('');
      setStatus(`已刪除「${label}」。`);
    } catch {
      setStatus('無法刪除配置。');
    }
  }

  return (
    <>
      <button type="button" className="submarine-action workshop-saved-trigger" onClick={open}>我的配置</button>
      <dialog ref={dialog} className="workshop-saved-dialog" aria-labelledby="workshop-saved-title">
        <div className="workshop-saved-heading">
          <div>
            <h3 id="workshop-saved-title">{vessel.title}常用配置</h3>
            <p>部件與套數會儲存在這個瀏覽器。</p>
          </div>
          <button type="button" className="submarine-action" onClick={() => dialog.current.close()}>關閉</button>
        </div>
        <form className="workshop-saved-form" onSubmit={save}>
          <label>
            <span>目前配置名稱</span>
            <input ref={nameField} type="text" maxLength={40} value={name} onChange={event => { setName(event.target.value); setStatus(''); }} placeholder="為這套配置取個名字" />
          </label>
          <button type="submit" className="submarine-action submarine-primary" disabled={!partIds.some(Boolean)}>儲存目前配置</button>
        </form>
        {status && <p role="status" className="workshop-saved-status">{status}</p>}
        {entries.length ? (
          <ul className="workshop-saved-list">
            {entries.map(entry => (
              <li key={entry.name}>
                <div>
                  <strong>{entry.name}</strong>
                  <p>{describeVesselParts(vessel, entry.partIds).filter(part => part.id).map(part => part.name).join('、')} · {entry.count} 套</p>
                </div>
                <div className="submarine-actions">
                  {pendingDelete === entry.name ? (
                    <>
                      <button type="button" className="submarine-action" onClick={() => remove(entry.name)}>確認刪除</button>
                      <button type="button" className="submarine-action" onClick={() => setPendingDelete('')}>取消</button>
                    </>
                  ) : (
                    <>
                      <button type="button" className="submarine-action submarine-primary" aria-label={`套用${entry.name}`} onClick={() => {
                        onApply(entry.partIds, entry.count);
                        dialog.current.close();
                      }}>套用</button>
                      <button type="button" className="submarine-action" aria-label={`刪除${entry.name}`} onClick={() => setPendingDelete(entry.name)}>刪除</button>
                    </>
                  )}
                </div>
              </li>
            ))}
          </ul>
        ) : <p className="workshop-saved-status">還沒有儲存的配置。</p>}
      </dialog>
    </>
  );
}
