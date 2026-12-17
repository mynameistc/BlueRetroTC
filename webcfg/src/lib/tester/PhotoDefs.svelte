<script lang="ts">
	let { glow = 6, soft = 6 }: { glow?: number; soft?: number } = $props();
</script>

<defs>
	<filter id="pglow" x="-50%" y="-50%" width="200%" height="200%">
		<feGaussianBlur stdDeviation={glow} result="b" />
		<feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
	</filter>
	<!-- Soft edges for the patches that cover the brand logos in the photos -->
	<filter id="psoft" x="-20%" y="-20%" width="140%" height="140%">
		<feGaussianBlur stdDeviation={soft} />
	</filter>
</defs>
