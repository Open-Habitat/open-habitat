package integrations

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"regexp"
	"time"
)

const (
	microsoftPinChoiceTTL      = 5 * time.Minute
	microsoftPinChoiceAccounts = 8
)

var microsoftPinToken = regexp.MustCompile(`^[0-9a-f]{32}$`)

// Only the presentation value may cross the browser boundary. Neither a
// child's drive/item ID nor the private snapshot is a browser choice.
type microsoftPinOffer struct {
	Confirm     string                   `json:"confirm,omitempty"`
	Destination string                   `json:"destination"`
	Files       int                      `json:"files"`
	Bytes       uint64                   `json:"bytes"`
	Additional  uint64                   `json:"additional"`
	Reusable    uint64                   `json:"reusable,omitempty"`
	Room        uint64                   `json:"room"`
	Children    []microsoftPinChildOffer `json:"children,omitempty"`
}

type microsoftPinChildOffer struct {
	Choice     string `json:"choice"`
	Name       string `json:"name"`
	Files      int    `json:"files"`
	Bytes      uint64 `json:"bytes"`
	Additional uint64 `json:"additional"`
}

// A reservation has no offer until the Graph read completes. Replacing it
// also invalidates any in-flight read for the same account.
type microsoftPinChoices struct {
	expires time.Time
	quote   microsoftPinQuote
	offer   microsoftPinOffer
}

// Resolve an opaque navigation choice and reserve its quote under one lock.
// A credential mutation then invalidates both the page and the in-flight quote.
func (c *Catalog) quoteMicrosoftPin(ctx context.Context, key, choice string) (microsoftPinOffer, error) {
	c.write.Lock()
	m, ok := c.entry(Microsoft).(*microsoft)
	if !ok || !validMicrosoftName(key) || !c.pinPolicy.configured() || c.stopping {
		c.write.Unlock()
		return microsoftPinOffer{}, errMicrosoftPinBinding
	}
	page := c.pinNavigation[key]
	if page == nil || !c.now().Before(page.expires) || page.targets[choice].binding.folder == "" {
		c.write.Unlock()
		return microsoftPinOffer{}, errMicrosoftPinChanged
	}
	target := page.targets[choice]
	b := target.binding
	reservation, scan, done, err := c.beginMicrosoftPinQuote(ctx, key)
	c.write.Unlock()
	if err != nil {
		return microsoftPinOffer{}, err
	}
	defer done()
	q, err := m.microsoftPinQuote(scan, c.env, key, b.drive, b.folder, &b, c.pinPolicy)
	if microsoftPinComponent(target.name) {
		q.label = target.name
	}
	return c.finishMicrosoftPinChoice(ctx, key, reservation, q, err)
}

func (c *Catalog) quoteMicrosoftPinChild(ctx context.Context, key, choice string) (microsoftPinOffer, error) {
	c.write.Lock()
	m, ok := c.entry(Microsoft).(*microsoft)
	current := c.pinChoices[key]
	if !ok || c.stopping || current == nil || !c.now().Before(current.expires) || choice == "" {
		c.write.Unlock()
		return microsoftPinOffer{}, errMicrosoftPinChanged
	}
	for i, child := range current.offer.Children {
		if choice == child.Choice {
			reservation, scan, done, err := c.beginMicrosoftPinQuote(ctx, key)
			c.write.Unlock()
			if err != nil {
				return microsoftPinOffer{}, err
			}
			defer done()
			q, err := m.microsoftPinQuoteChild(scan, c.env, current.quote, i, c.pinPolicy)
			q.label = child.Name // a validated component from the quoted plan
			return c.finishMicrosoftPinChoice(ctx, key, reservation, q, err)
		}
	}
	c.write.Unlock()
	return microsoftPinOffer{}, errMicrosoftPinChanged
}

func (c *Catalog) confirmMicrosoftPinChoice(ctx context.Context, key, choice string) error {
	c.write.Lock()
	defer c.write.Unlock()
	current := c.pinChoices[key]
	if current == nil || !c.now().Before(current.expires) || choice == "" || choice != current.offer.Confirm {
		return errMicrosoftPinChanged
	}
	if err := c.startMicrosoftPinLocked(ctx, current.quote); err != nil {
		return err
	}
	delete(c.pinChoices, key)
	return nil
}

// Caller holds c.write. Track even superseded scans until native cache access
// ends: the slot's owner must not hand the endpoint to another daemon earlier.
func (c *Catalog) beginMicrosoftPinQuote(ctx context.Context, key string) (*microsoftPinChoices, context.Context, func(), error) {
	if c.stopping || c.pinContext == nil || c.pinContext.Err() != nil {
		return nil, nil, nil, errMicrosoftPinBinding
	}
	if err := ctx.Err(); err != nil {
		return nil, nil, nil, err
	}
	reservation, err := c.reserveMicrosoftPinChoice(key)
	if err != nil {
		return nil, nil, nil, err
	}
	scan, cancel := context.WithCancel(ctx)
	stop := context.AfterFunc(c.pinContext, cancel)
	c.background.Add(1)
	return reservation, scan, func() {
		stop()
		cancel()
		c.background.Done()
	}, nil
}

// Caller holds c.write. Bound retained quotes; native separately serializes scans.
func (c *Catalog) reserveMicrosoftPinChoice(key string) (*microsoftPinChoices, error) {
	now := c.now()
	for k, v := range c.pinChoices {
		if !now.Before(v.expires) {
			delete(c.pinChoices, k)
		}
	}
	if c.pinChoices[key] == nil && len(c.pinChoices) >= microsoftPinChoiceAccounts {
		return nil, errMicrosoftPinIncomplete
	}
	if c.pinChoices == nil {
		c.pinChoices = make(map[string]*microsoftPinChoices)
	}
	p := &microsoftPinChoices{expires: now.Add(microsoftPinChoiceTTL)}
	c.pinChoices[key] = p
	return p, nil
}

func (c *Catalog) finishMicrosoftPinChoice(ctx context.Context, key string, p *microsoftPinChoices, q microsoftPinQuote, quoteErr error) (microsoftPinOffer, error) {
	c.write.Lock()
	defer c.write.Unlock()
	if c.pinChoices[key] != p || c.stopping || c.pinContext == nil || c.pinContext.Err() != nil || !c.now().Before(p.expires) {
		return microsoftPinOffer{}, errMicrosoftPinChanged
	}
	if err := ctx.Err(); err != nil {
		quoteErr = err
	}
	if quoteErr != nil {
		delete(c.pinChoices, key)
		return microsoftPinOffer{}, quoteErr
	}
	o := microsoftPinOffer{Destination: "~/cloud/" + q.destination, Files: q.plan.files, Bytes: q.plan.bytes, Additional: q.additional, Reusable: q.reusableBytes, Room: q.room}
	if q.additional <= q.room {
		o.Confirm = microsoftPinChoiceToken()
	}
	for _, child := range q.fitting {
		o.Children = append(o.Children, microsoftPinChildOffer{microsoftPinChoiceToken(), child.name, child.files, child.bytes, child.additional})
	}
	p.expires, p.quote, p.offer = c.now().Add(microsoftPinChoiceTTL), q, o
	// A presenter can filter or relabel its own slice without changing consent.
	o.Children = append([]microsoftPinChildOffer(nil), o.Children...)
	return o, nil
}

func microsoftPinChoiceToken() string {
	var b [16]byte
	rand.Read(b[:]) // Go's system CSPRNG never returns an error.
	return hex.EncodeToString(b[:])
}
