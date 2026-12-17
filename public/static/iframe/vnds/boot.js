/*
 * Runs the engine at the game's own resolution and lets the embed scale the
 * whole iframe up to fit. Its CSS, its fixed 120px message box and its font
 * scale math all assume native size; rendering it at a larger viewport is what
 * made text overflow the box.
 *
 * An external file, not an inline script: a tile policy in force may allow only
 * 'self', and an inline one would be dropped.
 */
(function () {
	var p = new URLSearchParams(location.search)
	var w = Number(p.get('w'))
	var h = Number(p.get('h'))
	if (w > 0 && h > 0) {
		document.documentElement.style.width = w + 'px'
		document.documentElement.style.height = h + 'px'
		document.body.style.width = w + 'px'
		document.body.style.height = h + 'px'
	}

	/*
	 * The engine's floor is 640x480 and it rejects anything smaller, silently
	 * falling back to the game's native size. At native size that is exactly
	 * what we want, so let it through.
	 */
	config.min_width = 100
	config.min_height = 100

	/*
	 * Its fullscreen branch fills the window instead of the game resolution,
	 * which is the behaviour we do NOT want here.
	 */
	config.is_fullscreen = false
})()
