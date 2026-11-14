import { Construction } from 'lucide-react';

export function Placeholder({ title, description }: { title: string; description: string }) {
  return (
    <div className="p-8">
      <header className="mb-8">
        <h1 className="text-2xl font-bold text-gray-900">{title}</h1>
        <p className="mt-1 text-sm text-gray-500">{description}</p>
      </header>

      <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-gray-300 bg-white py-20 text-center">
        <Construction className="h-10 w-10 text-gray-300" />
        <p className="mt-4 text-sm font-medium text-gray-500">
          Module en cours de construction
        </p>
        <p className="mt-1 max-w-md text-sm text-gray-400">
          Cette section sera développée dans la Phase 2 et les suivantes, à partir du prototype
          validé.
        </p>
      </div>
    </div>
  );
}
