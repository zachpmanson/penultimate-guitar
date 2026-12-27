type ImportProgressProps = {
  found: number;
  completed: number;
  total: number;
};

export default function ImportProgress({ found, completed, total }: ImportProgressProps) {
  return (
    <div>
      <div className="flex justify-between">
        <div>Found {found}</div>
        <div>Couldn&apos;t find {completed - found}</div>
      </div>
      <div
        role="progressbar"
        aria-label="Song search"
        aria-valuenow={completed}
        aria-valuemax={total}
        className="my-2 w-full bg-gray-200 rounded-full h-2.5"
      >
        <div
          className="bg-blue-600 h-2.5 rounded-full"
          style={{ width: `${total ? (100 * completed) / total : 0}%` }}
        />
      </div>
    </div>
  );
}
