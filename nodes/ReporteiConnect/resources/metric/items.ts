import { createHash } from 'crypto';
import type {
	IDataObject,
	IExecuteSingleFunctions,
	IHttpRequestOptions,
	IN8nHttpFullResponse,
	INodeExecutionData,
} from 'n8n-workflow';
import { NodeOperationError } from 'n8n-workflow';

export interface CatalogMetric {
	reference_key: string;
	component: string;
	metrics: string[];
	dimensions: Array<string | IDataObject>;
	recommended: boolean;
	references: { title: string | null; description: string | null };
}

interface SelectedMetric extends IDataObject {
	title: string;
	reference_key: string;
	component: string;
	metrics: string[];
	dimensions: Array<string | IDataObject>;
}

/**
 * The option value carries the whole catalog item, so a run sends exactly what the
 * catalog defined without reading the catalog again.
 */
export function toOptionValue(metric: CatalogMetric): string {
	return JSON.stringify({
		title: metric.references.title ?? metric.reference_key,
		reference_key: metric.reference_key,
		component: metric.component,
		metrics: metric.metrics,
		dimensions: metric.dimensions,
	});
}

function getSelectedMetrics(context: IExecuteSingleFunctions): SelectedMetric[] {
	const value = context.getNodeParameter('metrics') as unknown;
	const values = Array.isArray(value) ? value : [value];

	return values.map((entry) => {
		let metric = entry as SelectedMetric | null;
		if (typeof entry === 'string') {
			try {
				metric = JSON.parse(entry) as SelectedMetric;
			} catch {
				metric = null;
			}
		}
		if (!metric?.reference_key || !metric.component || !Array.isArray(metric.metrics)) {
			throw new NodeOperationError(
				context.getNode(),
				"A value in 'Metrics' is not a catalog item",
				{
					description: "Choose the metrics from the list of the 'Metrics' parameter.",
					itemIndex: context.getItemIndex(),
				},
			);
		}
		return { ...metric, dimensions: metric.dimensions ?? [] };
	});
}

/**
 * The API keys each result by a uuid the caller chooses. Deriving it from the metric lets the
 * response be matched back, and lets an identical request use the short cache of the API.
 */
function getMetricId({ reference_key, component, metrics, dimensions }: SelectedMetric): string {
	const hash = createHash('sha256')
		.update(JSON.stringify([reference_key, component, metrics, dimensions]))
		.digest('hex');
	return [
		hash.slice(0, 8),
		hash.slice(8, 12),
		`5${hash.slice(13, 16)}`,
		`8${hash.slice(17, 20)}`,
		hash.slice(20, 32),
	].join('-');
}

export async function addMetricItems(
	this: IExecuteSingleFunctions,
	requestOptions: IHttpRequestOptions,
): Promise<IHttpRequestOptions> {
	const metrics = getSelectedMetrics(this).map((metric) => ({
		id: getMetricId(metric),
		reference_key: metric.reference_key,
		component: metric.component,
		metrics: metric.metrics,
		dimensions: metric.dimensions,
	}));

	requestOptions.body = { ...(requestOptions.body as IDataObject), metrics };
	return requestOptions;
}

function isMetricFailure(result: unknown): boolean {
	const failure = result as IDataObject | null;
	return (
		typeof failure === 'object' &&
		typeof failure?.message === 'string' &&
		typeof failure?.type === 'string'
	);
}

export async function splitMetricResults(
	this: IExecuteSingleFunctions,
	_items: INodeExecutionData[],
	response: IN8nHttpFullResponse,
): Promise<INodeExecutionData[]> {
	const results = ((response.body as IDataObject)?.data ?? {}) as IDataObject;

	return getSelectedMetrics(this).map((metric) => {
		const result = results[getMetricId(metric)] ?? null;
		const failed = isMetricFailure(result);

		return {
			json: {
				title: metric.title,
				reference_key: metric.reference_key,
				component: metric.component,
				metrics: metric.metrics,
				dimensions: metric.dimensions,
				result: failed ? null : result,
				...(failed && { error: result }),
			},
		};
	});
}
