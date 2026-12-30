import type { ILoadOptionsFunctions, INodePropertyOptions } from 'n8n-workflow';
import { toOptionValue, type CatalogMetric } from '../resources/metric/items';
import { apiRequest } from '../shared/transport';
import { getCustomerHeaders } from './listSearch';

export async function getPlatforms(this: ILoadOptionsFunctions): Promise<INodePropertyOptions[]> {
	const { merchant } = (await apiRequest.call(this, 'GET', '/merchants/settings')) as {
		merchant: { available_integrations: Array<{ name: string; slug: string }> };
	};

	return merchant.available_integrations
		.map(({ name, slug }) => ({ name, value: slug }))
		.sort((a, b) => a.name.localeCompare(b.name));
}

export async function getMetrics(this: ILoadOptionsFunctions): Promise<INodePropertyOptions[]> {
	const platform = this.getCurrentNodeParameter('platform') as string;
	if (!platform) return [];

	const { data } = (await apiRequest.call(this, 'GET', `/metrics/${encodeURIComponent(platform)}`, {
		qs: { language: 'en' },
	})) as unknown as { data: CatalogMetric[] };

	// Containers only group other items: they return nothing, and the ones without values make the
	// API refuse the whole request.
	return data
		.filter(({ component, metrics }) => component !== 'container_v1' && metrics.length > 0)
		.sort((a, b) => Number(b.recommended) - Number(a.recommended))
		.map((metric) => ({
			name: `${metric.references.title ?? metric.reference_key} (${metric.component.replace(/_v\d+$/, '')})`,
			value: toOptionValue(metric),
			description: metric.references.description ?? undefined,
		}));
}

export async function getYouTubeCategories(
	this: ILoadOptionsFunctions,
): Promise<INodePropertyOptions[]> {
	const { categories } = (await apiRequest.call(this, 'GET', '/posts/youtube/categories', {
		headers: getCustomerHeaders(this),
		qs: {
			customer_integration: this.getCurrentNodeParameter('integrationId', { extractValue: true }),
			hl: 'en',
		},
	})) as unknown as { categories: Array<{ id: string; title: string }> };

	return categories.map(({ id, title }) => ({ name: title, value: id }));
}
