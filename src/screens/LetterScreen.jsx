import { useEffect, useState } from 'react';
import { repo } from '../lib/repo';
import { useNavigation } from '../context/NavigationContext';
import LetterEditor from './LetterEditor';
import './ListScreen.css';

export default function LetterScreen() {
  const { route, navigate } = useNavigation();
  const [letters, setLetters] = useState([]);
  const [search, setSearch] = useState('');
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    if (route.view === 'editor') return;
    repo.getAll('letters').then((rows) => {
      rows.sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
      setLetters(rows);
    });
  }, [route.view, reloadTick]);

  if (route.view === 'editor') {
    return (
      <LetterEditor
        key={route.letterId || 'new'}
        letterId={route.letterId}
        initialClientId={route.clientId || null}
        onClose={() => {
          setReloadTick((t) => t + 1);
          navigate({ tab: 'letter' });
        }}
      />
    );
  }

  const filtered = letters.filter((l) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return l.headline?.toLowerCase().includes(q) || l.recipientName?.toLowerCase().includes(q);
  });

  return (
    <div className="list-screen">
      <div className="list-header">
        <h1>Letters</h1>
        <button
          type="button"
          className="new-btn"
          onClick={() => navigate({ tab: 'letter', view: 'editor', letterId: null })}
        >
          + New Letter
        </button>
      </div>

      <input
        type="text"
        className="list-search"
        placeholder="Search by headline or recipient"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />

      <div className="list-items">
        {filtered.map((l) => (
          <button
            key={l.id}
            type="button"
            className="list-row"
            onClick={() => navigate({ tab: 'letter', view: 'editor', letterId: l.id })}
          >
            <span className="list-number">{l.headline || 'Untitled Letter'}</span>
            <span className="list-client">{l.recipientName || 'No recipient'}</span>
          </button>
        ))}
        {filtered.length === 0 && <p className="list-empty">No letters yet.</p>}
      </div>
    </div>
  );
}
