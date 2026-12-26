// nodebundle generates the unsigned envelope from the actual staged resources.
// Platform signing and verification remain separate build steps.
package main

import (
	"encoding/json"
	"log"
	"os"

	"imageflow/internal/desktop"
)

func main() {
	if len(os.Args) != 3 {
		log.Fatal("usage: nodebundle <resources> <channel>")
	}
	root, channel := os.Args[1], os.Args[2]
	if channel != "pixflow-3" && channel != "pixflow-windows-1" {
		log.Fatal("unknown node channel")
	}
	version, module, err := desktop.Bundle(root, channel)
	if err != nil {
		log.Fatal(err)
	}
	err = json.NewEncoder(os.Stdout).Encode(map[string]any{"version": version, "channel": channel, "api": desktop.NodeAPI, "source": "export default " + module})
	if err != nil {
		log.Fatal(err)
	}
}
