import { closeSettings } from "../../stores/settings";
import type { TvCommand } from "../protocol";
import { activePlayer, openTitle, selectAudio, selectSubtitle, stopPlaying } from "./nowPlaying";
import { submitField, typeText } from "./typing";

export function runCommand(command: TvCommand) {
	switch (command.type) {
		case "play":
			closeSettings();
			return openTitle({ title: command.title, resume: command.resume });
		case "pause":
			return activePlayer()?.pause();
		case "resume":
			return activePlayer()?.resume();
		case "seek":
			return activePlayer()?.seek(command.time);
		case "next":
			return activePlayer()?.next();
		case "stop":
			return stopPlaying();
		case "audio":
			return selectAudio(command.id);
		case "subtitle":
			return selectSubtitle(command.id);
		case "text":
			return void typeText(command.value);
		case "submit":
			return submitField();
	}
}
