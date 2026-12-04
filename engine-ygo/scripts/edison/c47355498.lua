--王家の眠る谷－ネクロバレー
--Necrovalley
--Learn Retro edison version: negates only card effects that target a card in the GY, so non-targeting GY effects (Rekindling, Red-Eyes Darkness Metal Dragon) work (2010 text "Negate any card effect that targets a card(s) in the GY"; Edison errata and ruling); plus the four cards the Edison ruling names (Question, Fiber Jar, Penguin Knight, Agido), 2026-12-02.
local s,id=GetID()
function s.initial_effect(c)
	--Activate
	local e0=Effect.CreateEffect(c)
	e0:SetType(EFFECT_TYPE_ACTIVATE)
	e0:SetCode(EVENT_FREE_CHAIN)
	c:RegisterEffect(e0)
	--All "Gravekeeper's" monsters on the field gain 500 ATK/DEF
	local e1a=Effect.CreateEffect(c)
	e1a:SetType(EFFECT_TYPE_FIELD)
	e1a:SetCode(EFFECT_UPDATE_ATTACK)
	e1a:SetRange(LOCATION_FZONE)
	e1a:SetTargetRange(LOCATION_MZONE,LOCATION_MZONE)
	e1a:SetTarget(function(e,c) return c:IsSetCard(SET_GRAVEKEEPERS) end)
	e1a:SetValue(500)
	c:RegisterEffect(e1a)
	local e1b=e1a:Clone()
	e1b:SetCode(EFFECT_UPDATE_DEFENSE)
	c:RegisterEffect(e1b)
	--Cards in the GY cannot be banished
	local e2a=Effect.CreateEffect(c)
	e2a:SetType(EFFECT_TYPE_FIELD)
	e2a:SetCode(EFFECT_CANNOT_REMOVE)
	e2a:SetRange(LOCATION_FZONE)
	e2a:SetTargetRange(LOCATION_GRAVE,0)
	e2a:SetCondition(function(e) return not Duel.IsPlayerAffectedByEffect(e:GetHandler():GetControler(),EFFECT_NECRO_VALLEY_IM) end)
	c:RegisterEffect(e2a)
	local e2b=e2a:Clone()
	e2b:SetTargetRange(0,LOCATION_GRAVE)
	e2b:SetCondition(function(e) return not Duel.IsPlayerAffectedByEffect(1-e:GetHandler():GetControler(),EFFECT_NECRO_VALLEY_IM) end)
	c:RegisterEffect(e2b)
	--Negate any card effect that targets a card in the GY (2010: only targeting effects; the GY cards get no EFFECT_NECRO_VALLEY,
	--so non-targeting effects that pick from the GY are not filtered out by aux.NecroValleyFilter)
	local e4=Effect.CreateEffect(c)
	e4:SetType(EFFECT_TYPE_FIELD+EFFECT_TYPE_CONTINUOUS)
	e4:SetCode(EVENT_CHAIN_SOLVING)
	e4:SetRange(LOCATION_FZONE)
	e4:SetOperation(s.disop)
	c:RegisterEffect(e4)
end
s.listed_series={SET_GRAVEKEEPERS}
function s.tgfilter(c,re)
	return c:IsLocation(LOCATION_GRAVE) and c:IsRelateToEffect(re)
		and not Duel.IsPlayerAffectedByEffect(c:GetControler(),EFFECT_NECRO_VALLEY_IM) and not c:IsHasEffect(EFFECT_NECRO_VALLEY_IM)
end
--Edison ruling: "Question", "Fiber Jar", "Penguin Knight" and "Agido" are negated by this card's effect even though they don't target.
--They use the whole GY (Fiber Jar, Question: both players'; Penguin Knight, Agido: their controller's), so they resolve only when every
--player whose GY they use is immune (Gravekeeper's Chief).
s.named={[78706415]=2,[38723936]=2,[36039163]=1,[16135253]=1}
function s.disop(e,tp,eg,ep,ev,re,r,rp)
	if not Duel.IsChainDisablable(ev) or re:GetHandler():IsHasEffect(EFFECT_NECRO_VALLEY_IM) then return end
	local both=s.named[re:GetHandler():GetOriginalCode()]
	if both then
		local p=re:GetHandlerPlayer()
		local im=function(q) return Duel.IsPlayerAffectedByEffect(q,EFFECT_NECRO_VALLEY_IM) end
		if not (im(p) and (both==1 or im(1-p))) then Duel.NegateEffect(ev) end
		return
	end
	if not re:IsHasProperty(EFFECT_FLAG_CARD_TARGET) then return end
	local tg=Duel.GetChainInfo(ev,CHAININFO_TARGET_CARDS)
	if tg and tg:IsExists(s.tgfilter,1,nil,re) then Duel.NegateEffect(ev) end
end
