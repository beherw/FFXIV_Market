import WorkshopSelect from './WorkshopSelect';

export default function WorkshopServerSelect({
  worlds, selectedWorld, selectedServerOption, onServerOptionChange,
}) {
  const servers = selectedWorld?.dcObj?.worlds ?? [];
  const dc = selectedWorld?.section;
  const current = servers.find(id => String(id) === String(selectedServerOption)) ?? dc;

  return (
    <label className="workshop-server-select">
      <span>查價範圍</span>
      <WorkshopSelect
        aria-label="查價伺服器"
        value={current ?? ''}
        disabled={!dc}
        onChange={event => {
          const selected = servers.find(id => String(id) === event.target.value);
          onServerOptionChange(selected ?? dc);
        }}
      >
        {!dc && <option value="">載入伺服器…</option>}
        {dc && <option value={dc}>全服搜尋</option>}
        {servers.map(id => <option key={id} value={id}>{worlds[id] || id}</option>)}
      </WorkshopSelect>
    </label>
  );
}
