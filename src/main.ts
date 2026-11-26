import { Notice, Plugin, PluginSettingTab, requestUrl, Setting } from 'obsidian';
import type { App, TFile } from 'obsidian';
import { addressOf, NotGridPin, read, request, SAY, serverUrl } from './logic';

interface GridPinSettings {
	server: string;
}

const DEFAULTS: GridPinSettings = { server: 'http://127.0.0.1:8080' };

export default class GridPinPlugin extends Plugin {
	settings: GridPinSettings = DEFAULTS;

	async onload() {
		this.settings = Object.assign({}, DEFAULTS, (await this.loadData()) as Partial<GridPinSettings> | null);
		this.addSettingTab(new GridPinSettingTab(this.app, this));
		this.addCommand({
			id: 'geocode-note',
			name: 'Geocode this note',
			checkCallback: (checking) => {
				const file = this.app.workspace.getActiveFile();
				if (!file || file.extension !== 'md') return false;
				if (!checking) void this.geocode(file);
				return true;
			},
		});
	}

	/** Asks the server about the note's address and writes the coordinates; tells the user what happened. */
	async geocode(file: TFile): Promise<void> {
		const address = addressOf(this.app.metadataCache.getFileCache(file)?.frontmatter?.address);
		if (address === null) {
			new Notice(SAY.noAddress);
			return;
		}
		const server = serverUrl(this.settings.server);
		if (server === null) {
			new Notice(SAY.badServer);
			return;
		}
		let body: unknown;
		try {
			const response = await requestUrl(request(server, address));
			if (response.status !== 200) {
				new Notice(SAY.status(server, response.status));
				return;
			}
			body = JSON.parse(response.text);
		} catch (error) {
			new Notice(error instanceof SyntaxError ? SAY.notGridPin(server) : SAY.noServer(server));
			return;
		}
		let answer;
		try {
			answer = read(body);
		} catch (error) {
			if (!(error instanceof NotGridPin)) throw error;
			new Notice(SAY.notGridPin(server));
			return;
		}
		if (answer.kind === 'none') {
			new Notice(SAY.none);
			return;
		}
		if (answer.kind === 'weak') {
			new Notice(SAY.weak(answer.text));
			return;
		}
		const { location, matchLevel, text } = answer;
		await this.app.fileManager.processFrontMatter(file, (properties: Record<string, unknown>) => {
			properties.location = location;
			properties.match_level = matchLevel;
		});
		new Notice(SAY.found(text));
	}
}

class GridPinSettingTab extends PluginSettingTab {
	private readonly plugin: GridPinPlugin;

	constructor(app: App, plugin: GridPinPlugin) {
		super(app, plugin);
		this.plugin = plugin;
	}

	display(): void {
		this.containerEl.empty();
		new Setting(this.containerEl)
			.setName('Server address')
			.setDesc('Your own gridpin serve. Addresses are sent only to this server.')
			.addText((text) =>
				text
					.setPlaceholder(DEFAULTS.server)
					.setValue(this.plugin.settings.server)
					.onChange(async (value) => {
						this.plugin.settings.server = value.trim() || DEFAULTS.server;
						await this.plugin.saveData(this.plugin.settings);
					}),
			);
	}
}
