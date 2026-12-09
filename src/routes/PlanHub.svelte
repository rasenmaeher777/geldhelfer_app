<script lang="ts">
  import PageHeader from '../components/PageHeader.svelte';
  import PageIntro from '../components/PageIntro.svelte';
  import Icon from '../components/Icon.svelte';
  import { href } from '../lib/router.svelte';

  const tools = [
    { path: '/living', label: 'Lebenshaltungskosten', icon: 'living', color: '', q: 'Wie viel kostet mein Leben pro Monat?', when: 'Als Erstes ansehen – die Grundlage für alles andere.' },
    { path: '/fixed', label: 'Fixkosten & Verträge', icon: 'repeat', color: 'red', q: 'Welche Zahlungen kommen jeden Monat sicher?', when: 'Nach dem ersten Import: erkannte Verträge bestätigen.' },
    { path: '/budget', label: 'Budget', icon: 'budget', color: 'blue', q: 'Wie viel will ich wofür ausgeben?', when: 'Wenn du Ausgaben bewusst begrenzen willst.' },
    { path: '/goals', label: 'Sparziele', icon: 'target', color: 'green', q: 'Wofür spare ich – und wie viel pro Monat?', when: 'Für Notgroschen, Urlaub, Auto & Co.' },
    { path: '/forecast', label: 'Prognose', icon: 'trending', color: 'teal', q: 'Reicht das Geld bis Monatsende?', when: 'Wenn es am Monatsende manchmal knapp wird.' },
    { path: '/simulations', label: 'Rechner', icon: 'calculator', color: 'violet', q: 'Was wäre, wenn …?', when: 'Sparplan, Entnahme, Zinsen und Steuern durchspielen.' },
  ];
</script>

<PageHeader title="Planen" eyebrow="Was kommt?" subtitle="Vom Rückblick zur Planung: Werkzeuge für die nächsten Wochen, Monate und Jahre." />

<PageIntro id="plan" icon="plan" tone="accent">
  <p>Der <strong>Rückblick</strong> zeigt, was passiert ist. Hier planst du, was passieren <strong>soll</strong>. Die Werkzeuge bauen aufeinander auf – am besten von oben nach unten durchgehen.</p>
</PageIntro>

<ol class="tools">
  {#each tools as t, i (t.path)}
    <li>
      <a class="card tool" href={href(t.path)}>
        <span class="step">{i + 1}</span>
        <span class="tile-ic {t.color}"><Icon name={t.icon} /></span>
        <span class="grow txt">
          <strong>{t.label}</strong>
          <span class="q">„{t.q}“</span>
          <small class="muted">{t.when}</small>
        </span>
        <Icon name="chevron-right" />
      </a>
    </li>
  {/each}
</ol>

<style>
  .tools { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--s-3); }
  @media (min-width: 900px) { .tools { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
  .tool { display: flex; align-items: center; gap: var(--s-4); padding: var(--s-4); position: relative; }
  .step { position: absolute; top: 10px; left: 10px; width: 20px; height: 20px; border-radius: 50%; background: var(--surface-2); color: var(--text-3); font-size: 0.72rem; font-weight: 700; display: grid; place-items: center; }
  .tool .tile-ic { margin-left: 14px; }
  .txt { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
  .q { color: var(--text); font-size: 0.95rem; }
</style>
