//go:build !darwin && !windows

package resolution

import "os"

func publish(root *os.Root, from, to string) error { return root.Link(from, to) }
