import { Shell } from '../ui/Shell';

type Schema = { type?: string | string[]; enum?: string[]; format?: string; $ref?: string };
type Spec = {
    info: { version: string; description: string }; paths: Record<string, { get: { summary: string; description?: string; parameters?: { name: string; in: string; description?: string; schema: Schema }[]; responses: Record<string, { description: string }> } }>;
    components: { schemas: Record<string, { properties: Record<string, Schema> }> };
};
const type = (s: Schema) => (s.enum ? s.enum.join(' | ') : [s.type].flat().join(' | ') + (s.format ? ` (${s.format})` : ''));

/** La page lit openapi.json : la documentation ne peut pas dire autre chose que le fichier. */
export default function ApiDocs({ spec }: { spec: Spec }) {
    return (
        <Shell title="Documentation de l'API" actions={<a className="btn btn-plain" href="/openapi.json" download>Télécharger OpenAPI</a>}>
            <p className="max-w-3xl">{spec.info.description} Version {spec.info.version}, 60 appels par minute.</p>
            <pre tabIndex={0} className="mt-4 overflow-x-auto rounded-xl bg-ink p-4 text-sm text-ground">{`curl -H "Authorization: Bearer VOTRE_JETON" ${location.origin}/api/v1/machines?status=down`}</pre>
            {Object.entries(spec.paths).map(([path, { get }]) => (
                <section key={path} className="mt-8 border-t border-line pt-5"><h2 className="text-xl">{get.summary}</h2><p className="mt-1 font-mono text-sm font-bold break-all text-info">GET /api{path}</p><p className="mt-1 text-mute">{get.description}</p>
                    {get.parameters && <dl className="mt-3 space-y-1.5">{get.parameters.map((p) => <div key={p.name}><dt className="inline font-mono text-sm font-bold">{p.name}</dt><dd className="inline"> : {p.description}. <span className="text-sm break-words text-mute">{type(p.schema)}</span></dd></div>)}</dl>}
                    <p className="mt-3 text-sm text-mute">Réponses : {Object.entries(get.responses).map(([c, r]) => `${c} ${r.description.toLowerCase()}`).join(' · ')}</p>
                </section>
            ))}
            <h2 className="mt-10 border-t border-line pt-5 text-xl">Champs</h2>
            {Object.entries(spec.components.schemas).map(([name, s]) => <details key={name} className="border-b border-line"><summary className="flex min-h-12 items-center font-bold">{name}</summary><dl className="pb-4">{Object.entries(s.properties).map(([k, v]) => <div key={k}><dt className="inline font-mono text-sm font-bold">{k}</dt><dd className="inline text-sm break-words text-mute"> : {type(v)}</dd></div>)}</dl></details>)}
        </Shell>
    );
}
